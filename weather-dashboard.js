// weather-dashboard.js
// Real-time Weather Dashboard JavaScript using Open-Meteo API (no API key required)

const DEFAULT_CITY = 'London';
const UNITS = 'metric'; // Only metric supported by Open-Meteo

// DOM Elements
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const currentWeatherDiv = document.getElementById('currentWeather');
const forecastDiv = document.getElementById('forecast');
const historyDiv = document.getElementById('history');
const loader = document.getElementById('loader');

let searchHistory = [];

function showLoader(show) {
  loader.style.display = show ? 'block' : 'none';
}

function saveHistory(city) {
  if (!searchHistory.includes(city)) {
    searchHistory.unshift(city);
    if (searchHistory.length > 10) searchHistory.pop();
    localStorage.setItem('weatherHistory', JSON.stringify(searchHistory));
    renderHistory();
  }
}

function loadHistory() {
  const hist = localStorage.getItem('weatherHistory');
  if (hist) {
    searchHistory = JSON.parse(hist);
    renderHistory();
  }
}

function renderHistory() {
  historyDiv.innerHTML = '';
  searchHistory.forEach(city => {
    const btn = document.createElement('button');
    btn.textContent = city;
    btn.className = 'history-btn';
    btn.onclick = () => fetchWeather(city);
    historyDiv.appendChild(btn);
  });
}

async function fetchWeather(city) {
  showLoader(true);
  try {
    // 1. Geocode city to get lat/lon
    const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
    const geoData = await geoRes.json();
    if (!geoData.results || geoData.results.length === 0) throw new Error('City not found');
    const { latitude, longitude, name, country } = geoData.results[0];
    // 2. Fetch current weather and forecast
    const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=temperature_2m,weathercode,apparent_temperature,precipitation,relative_humidity_2m,windspeed_10m&daily=temperature_2m_max,temperature_2m_min,weathercode,precipitation_sum&timezone=auto`);
    const weatherData = await weatherRes.json();
    renderCurrentWeather(weatherData, name, country);
    saveHistory(name);
    renderForecast(weatherData);
    showLoader(false);
  } catch (err) {
    showLoader(false);
    alert('Error: ' + err.message);
  }
}

function weatherCodeToDesc(code) {
  // Open-Meteo weather codes: https://open-meteo.com/en/docs#api_form
  const map = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Drizzle',
    55: 'Dense drizzle',
    56: 'Freezing drizzle',
    57: 'Freezing dense drizzle',
    61: 'Slight rain',
    63: 'Rain',
    65: 'Heavy rain',
    66: 'Freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snow fall',
    73: 'Snow fall',
    75: 'Heavy snow fall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with hail',
    99: 'Thunderstorm with heavy hail',
  };
  return map[code] || 'Unknown';
}

function weatherCodeToIcon(code) {
  // Simple icon mapping (could be improved)
  if (code === 0) return '☀️';
  if (code === 1 || code === 2) return '🌤️';
  if (code === 3) return '☁️';
  if (code >= 45 && code <= 48) return '🌫️';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return '🌧️';
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return '❄️';
  if (code >= 95) return '⛈️';
  return '❔';
}

function renderCurrentWeather(data, city, country) {
  const current = data.current_weather;
  const hourly = data.hourly;
  const nowIdx = hourly.time.findIndex(t => t === current.time);
  const humidity = hourly.relative_humidity_2m[nowIdx];
  const feels = hourly.apparent_temperature[nowIdx];
  const desc = weatherCodeToDesc(current.weathercode);
  const icon = weatherCodeToIcon(current.weathercode);
  const date = new Date(current.time);
  currentWeatherDiv.innerHTML = `
    <div class="weather-header">
      <h2>${city}, ${country || ''}</h2>
      <span>${date.toLocaleString()}</span>
    </div>
    <div class="weather-main">
      <span style="font-size:3em;">${icon}</span>
      <div class="weather-info">
        <div class="temp">${current.temperature.toFixed(1)}°C</div>
        <div class="desc">${desc}</div>
        <div>Feels like: ${feels.toFixed(1)}°C</div>
        <div>Humidity: ${humidity}%</div>
        <div>Wind: ${current.windspeed} km/h</div>
      </div>
    </div>
  `;
}

function renderForecast(data) {
  const daily = data.daily;
  forecastDiv.innerHTML = '';
  for (let i = 0; i < daily.time.length; i++) {
    const date = new Date(daily.time[i]);
    const icon = weatherCodeToIcon(daily.weathercode[i]);
    const desc = weatherCodeToDesc(daily.weathercode[i]);
    const tempMax = daily.temperature_2m_max[i];
    const tempMin = daily.temperature_2m_min[i];
    const precip = daily.precipitation_sum[i];
    const card = document.createElement('div');
    card.className = 'forecast-card';
    card.innerHTML = `
      <div class="forecast-date">${date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</div>
      <span style="font-size:2em;">${icon}</span>
      <div class="forecast-temp">${tempMin.toFixed(1)}°C - ${tempMax.toFixed(1)}°C</div>
      <div class="forecast-desc">${desc}</div>
      <div>Precipitation: ${precip} mm</div>
    `;
    forecastDiv.appendChild(card);
  }
}

searchBtn.onclick = () => {
  const city = cityInput.value.trim();
  if (city) fetchWeather(city);
};

cityInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') searchBtn.click();
});

// Auto-refresh every 10 minutes
setInterval(() => {
  if (searchHistory.length > 0) fetchWeather(searchHistory[0]);
}, 600000);

// Initial load
window.onload = function() {
  loadHistory();
  if (searchHistory.length > 0) {
    fetchWeather(searchHistory[0]);
  } else {
    fetchWeather(DEFAULT_CITY);
  }
};
