/**
 * Campus weather for tenant landing heroes.
 *
 * Open-Meteo forecast + air quality. No API key.
 * Weather is decorative: callers must tolerate `available: false`.
 */

import { prisma } from '../../lib/prisma.js';
import logger from '../../utils/logger.js';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const TIMEOUT_MS = 4000;
const CACHE_TTL_MS = 20 * 60 * 1000;
const GEO_TTL_MS = 24 * 60 * 60 * 1000;

/** @type {Map<string, { expiresAt: number, payload: object }>} */
const weatherCache = new Map();
/** @type {Map<string, { expiresAt: number, loc: object | null }>} */
const geoCache = new Map();

function abortableTimeout(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

async function fetchJson(url) {
  const t = abortableTimeout(TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: t.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    t.clear();
  }
}

function validCoord(lat, lng) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return null;
  }
  return { latitude, longitude };
}

function addressBits(contactAddress) {
  if (!contactAddress || typeof contactAddress !== 'object') {
    return { city: '', state: '' };
  }
  return {
    city: String(contactAddress.city || '').trim(),
    state: String(contactAddress.state || '').trim(),
  };
}

function formatLocationLabel(city, state) {
  if (city && state && city.toLowerCase() !== state.toLowerCase()) {
    return `${city}, ${state}`;
  }
  return city || state || null;
}

function resolveTimeOfDay(hour) {
  if (hour < 6) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  if (hour < 20) return 'evening';
  return 'night';
}

/**
 * WMO weather interpretation codes used by Open-Meteo.
 * @param {number} code
 */
export function conditionFromWmo(code) {
  const n = Number(code);
  if (!Number.isFinite(n)) return 'clear';
  if (n === 0 || n === 1) return 'clear';
  if (n === 2 || n === 3) return 'cloudy';
  if (n === 45 || n === 48) return 'fog';
  if (n >= 51 && n <= 67) return 'rain';
  if (n >= 80 && n <= 82) return 'rain';
  if (n >= 95) return 'storm';
  if (n >= 71 && n <= 77) return 'cloudy';
  if (n >= 85 && n <= 86) return 'cloudy';
  return 'cloudy';
}

function conditionLabel(condition) {
  switch (condition) {
    case 'cloudy':
      return 'Cloudy';
    case 'rain':
      return 'Rain';
    case 'storm':
      return 'Storm';
    case 'fog':
      return 'Fog';
    default:
      return 'Sunny';
  }
}

function weatherCopy(time, condition) {
  if (condition === 'rain') {
    if (time === 'morning') {
      return {
        headline: 'Wet start to the day.',
        detail: 'Keep indoor backups ready for assembly and games.',
      };
    }
    if (time === 'night') {
      return {
        headline: 'Rain overnight on campus.',
        detail: 'Check grounds and pickup points in the morning.',
      };
    }
    return {
      headline: 'Rain around campus.',
      detail: 'A good day to keep outdoor events flexible.',
    };
  }
  if (condition === 'storm') {
    return {
      headline: 'Stormy conditions nearby.',
      detail: 'Pause outdoor activity until the weather settles.',
    };
  }
  if (condition === 'fog') {
    return {
      headline: 'Low visibility around campus.',
      detail: 'Allow extra time for arrivals and transport.',
    };
  }
  if (condition === 'cloudy') {
    if (time === 'evening') {
      return {
        headline: 'A calm, overcast evening.',
        detail: 'A quiet stretch to review the day.',
      };
    }
    return {
      headline: 'Soft cloud cover today.',
      detail: 'Comfortable for classes and movement between blocks.',
    };
  }
  if (time === 'morning') {
    return {
      headline: 'A fresh start to the day.',
      detail: 'A good window to walk the campus before first bell.',
    };
  }
  if (time === 'afternoon') {
    return {
      headline: 'Bright and busy afternoon.',
      detail: 'Plenty of daylight left for classes and games.',
    };
  }
  if (time === 'evening') {
    return {
      headline: 'Bright and pleasant evening.',
      detail: 'Perfect time to plan tomorrow.',
    };
  }
  return {
    headline: 'A quiet night on campus.',
    detail: 'The school day is done — review and reset.',
  };
}

function weekdayLabel(isoDate) {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

function unavailable(reason, locationLabel = null) {
  return {
    available: false,
    reason,
    locationLabel,
    temperatureC: null,
    condition: 'clear',
    conditionLabel: 'Sunny',
    humidity: null,
    aqi: null,
    headline: '',
    detail: '',
    days: [],
  };
}

async function geocodeCity(city, state) {
  const query = [city, state].filter(Boolean).join(', ');
  if (!query) return null;
  const key = query.toLowerCase();
  const hit = geoCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.loc;

  try {
    const url = `${GEOCODE_URL}?name=${encodeURIComponent(query)}&count=1&language=en`;
    const json = await fetchJson(url);
    const first = json?.results?.[0];
    const loc = validCoord(first?.latitude, first?.longitude);
    const resolved = loc
      ? {
          ...loc,
          locationLabel:
            formatLocationLabel(first.name || city, first.admin1 || state) ||
            formatLocationLabel(city, state),
        }
      : null;
    geoCache.set(key, { expiresAt: Date.now() + GEO_TTL_MS, loc: resolved });
    return resolved;
  } catch (error) {
    logger.warn('weather.geocode failed', { query, message: error?.message });
    geoCache.set(key, { expiresAt: Date.now() + 30 * 60 * 1000, loc: null });
    return null;
  }
}

async function resolveLocation(tenant) {
  const { city, state } = addressBits(tenant?.contactAddress);
  const pin = validCoord(tenant?.campusLat, tenant?.campusLng);
  if (pin) {
    return {
      ...pin,
      locationLabel: formatLocationLabel(city, state) || 'Campus',
    };
  }
  if (city || state) {
    return geocodeCity(city, state);
  }
  return null;
}

function mapForecast(forecast, air, locationLabel) {
  const current = forecast?.current || {};
  const daily = forecast?.daily || {};
  const condition = conditionFromWmo(current.weather_code);
  const hour = Number.isFinite(Number(String(current.time || '').slice(11, 13)))
    ? Number(String(current.time).slice(11, 13))
    : new Date().getHours();
  const time = resolveTimeOfDay(hour);
  const copy = weatherCopy(time, condition);

  const times = Array.isArray(daily.time) ? daily.time : [];
  const highs = daily.temperature_2m_max || [];
  const lows = daily.temperature_2m_min || [];
  const codes = daily.weather_code || [];
  const days = times.slice(0, 7).map((iso, i) => ({
    weekday: weekdayLabel(iso),
    condition: conditionFromWmo(codes[i]),
    highC: Number(highs[i]),
    lowC: Number(lows[i]),
  })).filter((d) => Number.isFinite(d.highC) && Number.isFinite(d.lowC));

  const airCurrent = air?.current || {};
  const aqiRaw = airCurrent.us_aqi ?? airCurrent.european_aqi;
  const aqi = Number.isFinite(Number(aqiRaw)) ? Math.round(Number(aqiRaw)) : null;
  const humidity = Number.isFinite(Number(current.relative_humidity_2m))
    ? Math.round(Number(current.relative_humidity_2m))
    : null;
  const temperatureC = Number.isFinite(Number(current.temperature_2m))
    ? Number(current.temperature_2m)
    : null;

  return {
    available: temperatureC != null,
    reason: temperatureC != null ? null : 'incomplete',
    locationLabel,
    temperatureC,
    condition,
    conditionLabel: conditionLabel(condition),
    humidity,
    aqi,
    headline: copy.headline,
    detail: copy.detail,
    days,
  };
}

class WeatherService {
  /**
   * @param {string} tenantId
   */
  async getCampusWeather(tenantId) {
    if (!tenantId) return unavailable('no-tenant');

    const cached = weatherCache.get(tenantId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }

    const tenant = await prisma.tenant.findFirst({
      where: { id: tenantId },
      select: {
        campusLat: true,
        campusLng: true,
        contactAddress: true,
        schoolName: true,
      },
    });

    if (!tenant) return unavailable('no-tenant');

    const loc = await resolveLocation(tenant);
    if (!loc) {
      const empty = unavailable(
        'no-location',
        formatLocationLabel(
          addressBits(tenant.contactAddress).city,
          addressBits(tenant.contactAddress).state,
        ),
      );
      weatherCache.set(tenantId, {
        expiresAt: Date.now() + 5 * 60 * 1000,
        payload: empty,
      });
      return empty;
    }

    const common = `latitude=${loc.latitude}&longitude=${loc.longitude}`;
    const forecastUrl =
      `${FORECAST_URL}?${common}` +
      '&current=temperature_2m,relative_humidity_2m,weather_code,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min' +
      '&forecast_days=7&timezone=auto';
    const airUrl = `${AIR_URL}?${common}&current=us_aqi,european_aqi&timezone=auto`;

    try {
      const forecast = await fetchJson(forecastUrl);
      let air = null;
      try {
        air = await fetchJson(airUrl);
      } catch (error) {
        logger.warn('weather.air failed', { tenantId, message: error?.message });
      }
      const payload = mapForecast(forecast, air, loc.locationLabel);
      weatherCache.set(tenantId, {
        expiresAt: Date.now() + CACHE_TTL_MS,
        payload,
      });
      return payload;
    } catch (error) {
      logger.warn('weather.forecast failed', { tenantId, message: error?.message });
      if (cached?.payload) return cached.payload;
      return unavailable('upstream', loc.locationLabel);
    }
  }
}

export default new WeatherService();
