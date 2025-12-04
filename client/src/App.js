import React, { useState } from "react";
import axios from "axios";
import "./App.css"; // keep your styles

function formatDate(ts) {
  // ts is YYYY-MM-DD (string) for our daily cards
  return ts;
}

function WeatherCard({ day }) {
  return (
    <div className="card">
      <div className="card-date">{formatDate(day.date)}</div>
      <div className="card-temp">{Math.round(day.temp * 100) / 100}°C</div>
      <div className="card-desc">{day.description}</div>
    </div>
  );
}

export default function App() {
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  const getWeather = async () => {
    if (!city.trim()) {
      setError("Please enter a city name.");
      return;
    }
    setError("");
    setLoading(true);
    setData(null);

    try {
      // Use absolute server URL to avoid proxy issues
      const res = await axios.get(
        `http://localhost:4000/weather?city=${encodeURIComponent(city)}`
      );
      setData(res.data);
    } catch (err) {
      console.error("Client error:", err);
      const msg = err?.response?.data?.error || "City not found or server error.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <h1>Weather App</h1>

      <div className="search-row">
        <input
          className="input"
          type="text"
          placeholder="Enter city name"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") getWeather();
          }}
        />
        <button className="btn" onClick={getWeather} disabled={loading}>
          {loading ? "Searching..." : "Get Weather"}
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {data && (
        <>
          <div className="current">
            <h2>{data.location?.name} {data.location?.country ? `, ${data.location.country}` : ""}</h2>
            <p className="large">Temperature: {Math.round((data.current?.main?.temp ?? 0) * 100) / 100}°C</p>
            <p className="large">Condition: {data.current?.weather?.[0]?.description}</p>
          </div>

          <h3 className="forecast-title">5-Day Forecast</h3>
          <div className="cards">
            {data.daily && data.daily.length > 0 ? (
              data.daily.map((d, i) => <WeatherCard key={i} day={d} />)
            ) : (
              <p>No forecast available</p>
            )}
          </div>
        </>
      )}

      <footer className="credits">
        <small>Data from OpenWeatherMap · Built with React & Express</small>
      </footer>
    </div>
  );
}





