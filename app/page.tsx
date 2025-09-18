"use client";

import React, { useState, useEffect, useRef } from "react";

// Define type for prayer times
type PrayerTimes = {
  [key: string]: string; // e.g., Fajr: "05:00"
};

// Define type for city suggestions
type Suggestion = {
  city: string;
  country: string;
};

// Type for Nominatim response
type NominatimPlace = {
  display_name: string;
  address: {
    city?: string;
    town?: string;
    village?: string;
    country?: string;
  };
};

export default function Home() {
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [method, setMethod] = useState("2"); // Default ISNA
  const [nextPrayer, setNextPrayer] = useState<{ name: string; time: string } | null>(null);
  const [timeUntilNext, setTimeUntilNext] = useState<string>("");
  const typingTimeout = useRef<NodeJS.Timeout | null>(null);

  // Fetch prayer times
  useEffect(() => {
    if (city && country) {
      fetch(
        `https://api.aladhan.com/v1/timingsByCity?city=${city}&country=${country}&method=${method}`
      )
        .then((res) => res.json())
        .then((data) => setPrayerTimes(data.data.timings as PrayerTimes))
        .catch((err) => console.error(err));
    }
  }, [city, country, method]);

  // Autocomplete search using Nominatim
  const fetchCities = async (query: string) => {
    if (!query) {
      setSuggestions([]);
      return;
    }
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?city=${query}&format=json&addressdetails=1&limit=5`
      );
      const data: NominatimPlace[] = await res.json(); // ✅ typed instead of any
  
      setSuggestions(
        data.map((place) => {
          const cityName =
            place.address.city ||
            place.address.town ||
            place.address.village ||
            place.display_name.split(",")[0];
          const countryName = place.address.country || "";
          return { city: cityName, country: countryName };
        })
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleInputChange = (value: string) => {
    if (typingTimeout.current) clearTimeout(typingTimeout.current);

    typingTimeout.current = setTimeout(() => {
      fetchCities(value);
    }, 400);
  };

  const handleSelectSuggestion = (suggestion: Suggestion) => {
    setCity(suggestion.city);
    setCountry(suggestion.country);
    setSuggestions([]);
  };

  // Determine next prayer
  useEffect(() => {
    if (!prayerTimes) return;

    const now = new Date();
    const today = now.toISOString().split("T")[0];
    let next: { name: string; time: string } | null = null;
    let minDiff = Infinity;

    Object.entries(prayerTimes).forEach(([name, time]) => {
      const timeStr = time; // already string
      const cleanTime = timeStr.replace(/[^\d:]/g, "");
      const [hour, minute] = cleanTime.split(":").map(Number);
      const prayerDate = new Date(
        `${today}T${hour.toString().padStart(2, "0")}:${minute
          .toString()
          .padStart(2, "0")}:00`
      );
      const diff = prayerDate.getTime() - now.getTime();
      if (diff > 0 && diff < minDiff) {
        minDiff = diff;
        next = { name, time: timeStr };
      }
    });

    if (!next) {
      const fajrTime = prayerTimes["Fajr"];
      const [hour, minute] = fajrTime.split(":").map(Number);
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      const prayerDate = new Date(
        tomorrow.getFullYear(),
        tomorrow.getMonth(),
        tomorrow.getDate(),
        hour,
        minute
      );
      minDiff = prayerDate.getTime() - now.getTime();
      next = { name: "Fajr", time: fajrTime };
    }

    setNextPrayer(next);

    const hours = Math.floor(minDiff / (1000 * 60 * 60));
    const minutes = Math.floor((minDiff % (1000 * 60 * 60)) / (1000 * 60));
    setTimeUntilNext(`${hours}h ${minutes}m`);
  }, [prayerTimes]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-teal-50 flex flex-col items-center justify-start pt-16 px-4">
      <div className="w-full max-w-md backdrop-blur-md bg-white/70 rounded-3xl shadow-2xl p-8 flex flex-col space-y-6 border border-white/30">
        <h1 className="text-3xl font-extrabold text-center text-indigo-900 drop-shadow-md">
          🕌 Prayer Times
        </h1>

        {/* Location input */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search city..."
            className="w-full border border-gray-300 rounded-xl p-3 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 transition"
            onChange={(e) => handleInputChange(e.target.value)}
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-20 w-full bg-white border border-gray-300 rounded-xl mt-1 max-h-52 overflow-y-auto shadow-lg">
              {suggestions.map((s, idx) => (
                <li
                  key={idx}
                  className="p-3 text-gray-900 hover:bg-indigo-600 hover:text-white cursor-pointer transition-colors"
                  onClick={() => handleSelectSuggestion(s)}
                >
                  {s.city}, {s.country}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Calculation method */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Calculation Method
          </label>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="w-full border border-gray-300 rounded-xl p-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 transition"
          >
            <option value="2">ISNA (North America)</option>
            <option value="3">Muslim World League</option>
            <option value="4">Umm al-Qura, Makkah</option>
            <option value="5">Egyptian General Authority</option>
            <option value="12">University of Tehran</option>
          </select>
        </div>

        {/* Next prayer countdown */}
        {nextPrayer && (
          <p className="text-center text-indigo-700 font-semibold text-lg">
            Next prayer: <span className="font-bold">{nextPrayer.name}</span> in <span>{timeUntilNext}</span>
          </p>
        )}

        {/* Prayer times list */}
        {prayerTimes && (
          <div className="grid grid-cols-2 gap-4">
            {Object.entries(prayerTimes).map(([name, time]) => (
              <div
                key={name}
                className={`flex flex-col justify-center items-center rounded-xl p-4 shadow-md transition ${
                  nextPrayer?.name === name
                    ? "bg-indigo-100 border border-indigo-300 font-bold"
                    : "bg-white border border-gray-200"
                }`}
              >
                <span className="text-gray-700">{name}</span>
                <span className="text-gray-900 text-xl mt-1">{time}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
