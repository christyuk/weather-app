// server/index.ts
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import axios from "axios";

dotenv.config();
const app = express();
app.use(cors());

const API_KEY = process.env.OPENWEATHER_API_KEY;
const PORT = process.env.PORT || 4000;

if (!API_KEY) {
  console.error("OPENWEATHER_API_KEY missing in .env");
  process.exit(1);
}

// Helper: get current weather by city name
async function fetchCurrent(city: string) {
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(
    city
  )}&units=metric&appid=${API_KEY}`;
  const res = await axios.get(url);
  return res.data;
}

// Helper: get 5-day forecast (3h steps) and pick one reading per day
async function fetchForecast(city: string) {
  const url = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(
    city
  )}&units=metric&appid=${API_KEY}`;
  const res = await axios.get(url);
  // res.data.list is an array of 3-hour forecasts. We'll pick approx midday item for each day.
  const list = res.data.list as any[];
  const days: any[] = [];
  const seenDates = new Set<string>();
  for (const item of list) {
    const dtTxt: string = item.dt_txt; // "2025-12-03 12:00:00"
    const date = dtTxt.split(" ")[0];
    if (!seenDates.has(date) && dtTxt.includes("12:00:00")) {
      days.push(item);
      seenDates.add(date);
    }
    if (seenDates.size >= 5) break;
  }
  // fallback: if we didn't get 5 noon items, fill with earliest distinct dates
  if (days.length < 5) {
    seenDates.clear();
    for (const item of list) {
      const date = item.dt_txt.split(" ")[0];
      if (!seenDates.has(date)) {
        days.push(item);
        seenDates.add(date);
      }
      if (days.length >= 5) break;
    }
  }
  return days;
}

app.get("/weather", async (req, res) => {
  try {
    const city = (req.query.city as string) || "";
    if (!city.trim()) return res.json({ error: "City required" });

    // Fetch current + forecast in parallel
    const [currentData, forecastData] = await Promise.all([
      fetchCurrent(city),
      fetchForecast(city),
    ]);

    // Build response shape expected by your client
    const response = {
      location: {
        name: currentData.name,
        country: currentData.sys?.country,
      },
      current: {
        temp: currentData.main?.temp,
        feels_like: currentData.main?.feels_like,
        weather: currentData.weather?.[0], // { main, description, icon }
      },
      daily: forecastData.map((d: any) => ({
        dt: d.dt,
        temp: d.main?.temp,
        weather: d.weather?.[0],
      })),
    };

    res.json(response);
  } catch (err: any) {
    console.error("Weather API error:", err?.response?.data || err.message);
    // If external API returned 401 or other code, surface a simple message
    const msg =
      err?.response?.data?.message ||
      err?.message ||
      "Weather fetch failed";
    res.status(500).json({ error: msg });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
