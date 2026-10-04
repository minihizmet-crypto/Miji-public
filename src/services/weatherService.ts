// Mini AI Canlı Hava Durumu Servisi (Open-Meteo Entegrasyonu - Sıfır API Key, Anlık Veri)

const WEATHER_CODES: Record<number, string> = {
  0: "Açık ve Güneşli ☀️",
  1: "Çoğunlukla Açık 🌤️",
  2: "Parçalı Bulutlu ⛅",
  3: "Kapalı ve Bulutlu ☁️",
  45: "Sisli 🌫️",
  48: "Kırağılı Sis 🌫️",
  51: "Hafif Çiseleyen Yağmur 🌦️",
  53: "Orta Şiddetli Çisenti 🌦️",
  55: "Yoğun Çisenti 🌧️",
  61: "Hafif Yağmurlu 🌧️",
  63: "Orta Şiddetli Yağmur 🌧️",
  65: "Kuvvetli Sağanak Yağmur 🌧️",
  71: "Hafif Kar Yağışlı 🌨️",
  73: "Orta Şiddetli Kar 🌨️",
  75: "Yoğun Kar Yağışlı ❄️",
  77: "Kar Taneleri / Dolu 🌨️",
  80: "Yerel Sağanak Yağış 🌦️",
  81: "Sağanak Yağış 🌧️",
  82: "Kuvvetli Fırtınalı Sağanak ⛈️",
  85: "Hafif Kar Sağanağı 🌨️",
  86: "Yoğun Kar Sağanağı ❄️",
  95: "Gök Gürültülü Fırtına ⛈️",
  96: "Dolu ile Birlikte Gök Gürültülü Fırtına ⛈️",
  99: "Şiddetli Dolu ve Fırtına ⛈️"
};

export interface LiveWeatherInfo {
  city: string;
  country: string;
  temperature: number;
  apparentTemperature: number;
  description: string;
  humidity: number;
  windSpeed: number;
  precipitation: number;
  formattedSummary: string;
}

export async function fetchLiveWeather(cityQuery: string): Promise<LiveWeatherInfo | null> {
  try {
    const cleanCity = cityQuery.replace(/(?:hava\s*durumu|hava\s*nasıl|bugün|yarın|kaç\s*derece|\?|[.,!])/gi, "").trim() || "İstanbul";
    
    // 1. Geocoding
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleanCity)}&count=1&language=tr&format=json`;
    const geoRes = await fetch(geoUrl);
    if (!geoRes.ok) return null;
    const geoData = await geoRes.json();
    if (!geoData.results || geoData.results.length === 0) return null;

    const { latitude, longitude, name, country } = geoData.results[0];

    // 2. Anlık Hava Durumu
    const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=auto`;
    const fRes = await fetch(forecastUrl);
    if (!fRes.ok) return null;
    const fData = await fRes.json();
    const cur = fData.current;
    if (!cur) return null;

    const desc = WEATHER_CODES[cur.weather_code] || "Açık 🌤️";
    const formattedSummary = `${name} (${country || "Türkiye"}): Sıcaklık ${cur.temperature_2m}°C (Hissedilen: ${cur.apparent_temperature}°C), ${desc}, Nem: %${cur.relative_humidity_2m}, Rüzgar: ${cur.wind_speed_10m} km/s, Yağış: ${cur.precipitation} mm`;

    return {
      city: name,
      country: country || "Türkiye",
      temperature: cur.temperature_2m,
      apparentTemperature: cur.apparent_temperature,
      description: desc,
      humidity: cur.relative_humidity_2m,
      windSpeed: cur.wind_speed_10m,
      precipitation: cur.precipitation,
      formattedSummary
    };
  } catch (err) {
    console.warn("Live weather fetch error:", err);
    return null;
  }
}
