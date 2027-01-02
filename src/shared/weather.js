// Zero-API-key live weather via Open-Meteo (geocoding + current + 5-day forecast)
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const weatherCache = new Map();

function setWeatherCache(key, value) {
  if (weatherCache.has(key)) weatherCache.delete(key);
  weatherCache.set(key, value);
  while (weatherCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = weatherCache.keys().next().value;
    weatherCache.delete(oldestKey);
  }
}

const WMO_LABELS = {
  0: { label: 'Ciel dégagé', icon: '☀️' },
  1: { label: 'Peu nuageux', icon: '🌤️' },
  2: { label: 'Partiellement nuageux', icon: '⛅' },
  3: { label: 'Couvert', icon: '☁️' },
  45: { label: 'Brouillard', icon: '🌫️' },
  48: { label: 'Brouillard givrant', icon: '🌫️' },
  51: { label: 'Bruine légère', icon: '🌦️' },
  53: { label: 'Bruine', icon: '🌦️' },
  55: { label: 'Bruine dense', icon: '🌧️' },
  61: { label: 'Pluie faible', icon: '🌦️' },
  63: { label: 'Pluie modérée', icon: '🌧️' },
  65: { label: 'Pluie forte', icon: '🌧️' },
  71: { label: 'Neige faible', icon: '🌨️' },
  73: { label: 'Neige modérée', icon: '❄️' },
  75: { label: 'Neige forte', icon: '❄️' },
  80: { label: 'Averses faibles', icon: '🌦️' },
  81: { label: 'Averses', icon: '🌧️' },
  82: { label: 'Forte averse', icon: '⛈️' },
  95: { label: 'Orage', icon: '⛈️' },
  96: { label: 'Orage avec grêle', icon: '⛈️' },
  99: { label: 'Orage violent', icon: '⛈️' }
};

const DAY_SHORT_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

function decodeWmo(code, isDay) {
  if (code === 0 && isDay === 0) return { label: 'Nuit claire', icon: '🌙' };
  if ((code === 1 || code === 2) && isDay === 0) return { label: 'Nuit nuageuse', icon: '☁️' };
  return WMO_LABELS[code] || { label: 'Variable', icon: '🌤️' };
}

async function getWeather(city = 'Paris', forceRefresh = false) {
  const key = String(city || 'Paris').trim().toLowerCase();
  const cached = weatherCache.get(key);
  if (!forceRefresh && cached && Date.now() - cached.updatedAt < CACHE_TTL_MS) {
    return cached;
  }

  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=fr&format=json`;
    const geoRes = await fetch(geoUrl, { signal: AbortSignal.timeout(8000) });
    if (!geoRes.ok) throw new Error(`Geocoding HTTP ${geoRes.status}`);
    const geoData = await geoRes.json();
    const loc = geoData?.results?.[0];
    if (!loc) throw new Error(`Ville introuvable: ${city}`);
    const lat = Number(loc.latitude);
    const lon = Number(loc.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new Error('Coordonnées invalides');
    }

    const wxUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,relative_humidity_2m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5`;

    const wxRes = await fetch(wxUrl, { signal: AbortSignal.timeout(8000) });
    if (!wxRes.ok) throw new Error(`Weather HTTP ${wxRes.status}`);
    const wx = await wxRes.json();

    const cur = wx.current || {};
    const daily = wx.daily || {};
    const decoded = decodeWmo(cur.weather_code, cur.is_day);

    const times = Array.isArray(daily.time) ? daily.time : [];
    const forecast = times.slice(0, 5).map((iso, i) => {
      const d = new Date(`${iso}T12:00:00`);
      const dec = decodeWmo(daily.weather_code?.[i], 1);
      return {
        date: iso,
        day: i === 0 ? 'Auj.' : DAY_SHORT_FR[d.getDay()] || iso.slice(5),
        icon: dec.icon,
        label: dec.label,
        min: daily.temperature_2m_min?.[i] !== undefined ? Math.round(daily.temperature_2m_min[i]) : null,
        max: daily.temperature_2m_max?.[i] !== undefined ? Math.round(daily.temperature_2m_max[i]) : null
      };
    });

    const result = {
      city: loc.name,
      country: loc.country_code || '',
      temp: Math.round(cur.temperature_2m ?? 0),
      feelsLike: Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
      humidity: Math.round(cur.relative_humidity_2m ?? 0),
      wind: Math.round(cur.wind_speed_10m ?? 0),
      min: daily.temperature_2m_min?.[0] !== undefined ? Math.round(daily.temperature_2m_min[0]) : null,
      max: daily.temperature_2m_max?.[0] !== undefined ? Math.round(daily.temperature_2m_max[0]) : null,
      label: decoded.label,
      icon: decoded.icon,
      forecast,
      updatedAt: Date.now(),
      error: null
    };

    setWeatherCache(key, result);
    return result;
  } catch (err) {
    if (cached) return { ...cached, stale: true };
    return {
      city,
      country: '',
      temp: null,
      label: 'Hors ligne',
      icon: '☁️',
      forecast: [],
      updatedAt: Date.now(),
      error: err.message
    };
  }
}

module.exports = { getWeather };
