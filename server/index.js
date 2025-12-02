// server/index.js
const express = require("express");
const cors = require("cors");
const axios = require("axios");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const API_KEY = process.env.OPENWEATHER_API_KEY;
if (!API_KEY) {
  console.error("Missing OPENWEATHER_API_KEY in server/.env");
  process.exit(1);
}

// Helper: get current weather by city (2.5)
async function getCurrentByCity(city) {
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`;
  return axios.get(url);
}

// Helper: get 5-day forecast (3-hour steps) by city
async function getForecastByCity(city) {
  const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`;
  return axios.get(url);
}

// Convert forecast (3-hour) -> 5 daily cards (simple pick midday or first of day)
function pickDailyFromForecast(forecastData) {
  const daily = [];
  const seenDates = new Set();
  for (const item of forecastData.list) {
    const dt_txt = item.dt_txt; // "2025-12-02 12:00:00"
    const date = dt_txt.split(" ")[0];
    // pick the 12:00 entry if available, otherwise first time we see that date
    const time = dt_txt.split(" ")[1];
    if (!seenDates.has(date) && (time === "12:00:00" || !daily.some(d=>d.date===date))) {
      daily.push({
        date,
        temp: item.main.temp,
        description: item.weather && item.weather[0] && item.weather[0].description,
        raw: item
      });
      seenDates.add(date);
    }
    if (daily.length >= 5) break;
  }
  return daily;
}

app.get("/weather", async (req, res) => {
  try {
    const city = String(req.query.city || "").trim();
    if (!city) return res.status(400).json({ error: "City required" });

    // fetch current + forecast in parallel
    const [curRes, fRes] = await Promise.allSettled([
      getCurrentByCity(city),
      getForecastByCity(city)
    ]);

    if (curRes.status !== "fulfilled") {
      const errData = curRes.reason?.response?.data || curRes.reason?.message;
      console.error("Current weather error:", errData);
      return res.status(500).json({ error: "Weather fetch failed" });
    }
    if (fRes.status !== "fulfilled") {
      const errData = fRes.reason?.response?.data || fRes.reason?.message;
      console.error("Forecast error:", errData);
      // still return current if forecast fails
      return res.json({
        location: {
          name: curRes.value.data.name,
          country: curRes.value.data.sys?.country
        },
        current: curRes.value.data,
        daily: []
      });
    }

    const current = curRes.value.data;
    const forecast = fRes.value.data;
    const daily = pickDailyFromForecast(forecast);

    res.json({
      location: {
        name: current.name,
        country: current.sys?.country
      },
      current,
      daily
    });
  } catch (err) {
    console.error("Unhandled server error:", err);
    res.status(500).json({ error: "Weather fetch failed" });
  }
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});


