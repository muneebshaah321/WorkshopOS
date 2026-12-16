/* =========================================================
   GEO DATA — countries, dial codes, phone rules and cities.

   Used by the Add / Edit Client form. `phone` is the allowed length
   range of the *national* number (digits only, without the country
   code and without a leading trunk "0").
========================================================= */

export const COUNTRIES = [
  { iso: "PK", name: "Pakistan", flag: "🇵🇰", dial: "92", phone: [9, 10], example: "300 1234567", cities: ["Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad", "Multan", "Peshawar", "Quetta", "Sialkot", "Gujranwala", "Hyderabad", "Bahawalpur", "Sargodha", "Sukkur", "Abbottabad", "Gujrat", "Sahiwal", "Mardan"] },
  { iso: "IN", name: "India", flag: "🇮🇳", dial: "91", phone: [10, 10], example: "98765 43210", cities: ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Pune", "Ahmedabad", "Jaipur", "Lucknow", "Surat", "Chandigarh", "Kochi", "Indore"] },
  { iso: "AF", name: "Afghanistan", flag: "🇦🇫", dial: "93", phone: [9, 9], example: "70 123 4567", cities: ["Kabul", "Kandahar", "Herat", "Mazar-i-Sharif", "Jalalabad"] },
  { iso: "AU", name: "Australia", flag: "🇦🇺", dial: "61", phone: [9, 9], example: "412 345 678", cities: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Canberra"] },
  { iso: "BH", name: "Bahrain", flag: "🇧🇭", dial: "973", phone: [8, 8], example: "3600 1234", cities: ["Manama", "Riffa", "Muharraq", "Hamad Town"] },
  { iso: "BD", name: "Bangladesh", flag: "🇧🇩", dial: "880", phone: [10, 10], example: "1712 345678", cities: ["Dhaka", "Chattogram", "Khulna", "Rajshahi", "Sylhet"] },
  { iso: "CA", name: "Canada", flag: "🇨🇦", dial: "1", phone: [10, 10], example: "416 555 0123", cities: ["Toronto", "Vancouver", "Montreal", "Calgary", "Ottawa", "Edmonton", "Winnipeg"] },
  { iso: "CN", name: "China", flag: "🇨🇳", dial: "86", phone: [11, 11], example: "131 2345 6789", cities: ["Beijing", "Shanghai", "Guangzhou", "Shenzhen", "Chengdu"] },
  { iso: "EG", name: "Egypt", flag: "🇪🇬", dial: "20", phone: [10, 10], example: "100 123 4567", cities: ["Cairo", "Alexandria", "Giza", "Port Said"] },
  { iso: "FR", name: "France", flag: "🇫🇷", dial: "33", phone: [9, 9], example: "6 12 34 56 78", cities: ["Paris", "Marseille", "Lyon", "Toulouse", "Nice"] },
  { iso: "DE", name: "Germany", flag: "🇩🇪", dial: "49", phone: [10, 11], example: "151 2345 6789", cities: ["Berlin", "Munich", "Hamburg", "Frankfurt", "Cologne"] },
  { iso: "ID", name: "Indonesia", flag: "🇮🇩", dial: "62", phone: [9, 12], example: "812 3456 7890", cities: ["Jakarta", "Surabaya", "Bandung", "Medan"] },
  { iso: "IE", name: "Ireland", flag: "🇮🇪", dial: "353", phone: [9, 9], example: "85 123 4567", cities: ["Dublin", "Cork", "Galway", "Limerick"] },
  { iso: "IT", name: "Italy", flag: "🇮🇹", dial: "39", phone: [9, 11], example: "312 345 6789", keepLeadingZero: true, cities: ["Rome", "Milan", "Naples", "Turin", "Florence"] },
  { iso: "JP", name: "Japan", flag: "🇯🇵", dial: "81", phone: [10, 10], example: "90 1234 5678", cities: ["Tokyo", "Osaka", "Yokohama", "Nagoya", "Kyoto"] },
  { iso: "KW", name: "Kuwait", flag: "🇰🇼", dial: "965", phone: [8, 8], example: "5000 1234", cities: ["Kuwait City", "Hawalli", "Salmiya", "Farwaniya"] },
  { iso: "MY", name: "Malaysia", flag: "🇲🇾", dial: "60", phone: [9, 10], example: "12 345 6789", cities: ["Kuala Lumpur", "George Town", "Johor Bahru", "Ipoh"] },
  { iso: "NP", name: "Nepal", flag: "🇳🇵", dial: "977", phone: [8, 10], example: "984 1234567", cities: ["Kathmandu", "Pokhara", "Lalitpur", "Biratnagar"] },
  { iso: "NL", name: "Netherlands", flag: "🇳🇱", dial: "31", phone: [9, 9], example: "6 12345678", cities: ["Amsterdam", "Rotterdam", "The Hague", "Utrecht"] },
  { iso: "NZ", name: "New Zealand", flag: "🇳🇿", dial: "64", phone: [8, 10], example: "21 123 4567", cities: ["Auckland", "Wellington", "Christchurch", "Hamilton"] },
  { iso: "OM", name: "Oman", flag: "🇴🇲", dial: "968", phone: [8, 8], example: "9212 3456", cities: ["Muscat", "Salalah", "Sohar", "Nizwa"] },
  { iso: "QA", name: "Qatar", flag: "🇶🇦", dial: "974", phone: [8, 8], example: "3312 3456", cities: ["Doha", "Al Rayyan", "Al Wakrah", "Umm Salal"] },
  { iso: "SA", name: "Saudi Arabia", flag: "🇸🇦", dial: "966", phone: [8, 9], example: "50 123 4567", cities: ["Riyadh", "Jeddah", "Mecca", "Medina", "Dammam", "Khobar", "Taif"] },
  { iso: "SG", name: "Singapore", flag: "🇸🇬", dial: "65", phone: [8, 8], example: "8123 4567", cities: ["Singapore"] },
  { iso: "ZA", name: "South Africa", flag: "🇿🇦", dial: "27", phone: [9, 9], example: "71 123 4567", cities: ["Johannesburg", "Cape Town", "Durban", "Pretoria"] },
  { iso: "ES", name: "Spain", flag: "🇪🇸", dial: "34", phone: [9, 9], example: "612 34 56 78", cities: ["Madrid", "Barcelona", "Valencia", "Seville"] },
  { iso: "LK", name: "Sri Lanka", flag: "🇱🇰", dial: "94", phone: [9, 9], example: "71 234 5678", cities: ["Colombo", "Kandy", "Galle", "Jaffna"] },
  { iso: "TR", name: "Turkey", flag: "🇹🇷", dial: "90", phone: [10, 10], example: "501 234 56 78", cities: ["Istanbul", "Ankara", "Izmir", "Bursa"] },
  { iso: "AE", name: "United Arab Emirates", flag: "🇦🇪", dial: "971", phone: [8, 9], example: "50 123 4567", cities: ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Al Ain", "Ras Al Khaimah", "Fujairah"] },
  { iso: "GB", name: "United Kingdom", flag: "🇬🇧", dial: "44", phone: [9, 10], example: "7400 123456", cities: ["London", "Birmingham", "Manchester", "Liverpool", "Leeds", "Glasgow", "Bristol", "Edinburgh"] },
  { iso: "US", name: "United States", flag: "🇺🇸", dial: "1", phone: [10, 10], example: "415 555 0132", cities: ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix", "Philadelphia", "San Antonio", "San Diego"] },
];

/** Pakistan and India first (most used), everyone else alphabetical. */
export const PRIORITY_ISO = ["PK", "IN"];
export const PRIORITY_COUNTRIES = PRIORITY_ISO.map((iso) => COUNTRIES.find((c) => c.iso === iso));
export const OTHER_COUNTRIES = COUNTRIES.filter((c) => !PRIORITY_ISO.includes(c.iso)).sort((a, b) =>
  a.name.localeCompare(b.name)
);

export const DEFAULT_COUNTRY = "Pakistan";

export const getCountryByName = (name) =>
  COUNTRIES.find((c) => c.name.toLowerCase() === String(name || "").trim().toLowerCase()) || null;

export const getCountryByIso = (iso) => COUNTRIES.find((c) => c.iso === iso) || null;

/**
 * Split a stored phone string ("+92 300 1234567") into the matching country
 * and the national number. Returns null country when no known dial code leads
 * the string. When several countries share a dial code (US/CA = +1) the
 * `preferIso` country wins.
 */
export function parsePhone(raw, preferIso = null) {
  const value = String(raw || "").trim();
  const digitsOnly = value.replace(/[^\d+]/g, "");
  let body = null;

  if (digitsOnly.startsWith("+")) body = digitsOnly.slice(1);
  else if (digitsOnly.startsWith("00")) body = digitsOnly.slice(2);
  if (body === null) return { country: null, national: value.replace(/\D/g, "") };

  for (let len = 4; len >= 1; len--) {
    const code = body.slice(0, len);
    const matches = COUNTRIES.filter((c) => c.dial === code);
    if (matches.length) {
      const country = matches.find((c) => c.iso === preferIso) || matches[0];
      return { country, national: body.slice(len) };
    }
  }
  return { country: null, national: body };
}

/** Strip formatting and a leading trunk "0" (unless the country keeps it). */
export function cleanNational(raw, country) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (!country?.keepLeadingZero) digits = digits.replace(/^0+/, "");
  return digits;
}

/** Validate a national number against a country's rule. Returns an error string or "". */
export function validateNational(raw, country) {
  const digits = cleanNational(raw, country);
  if (!digits) return "Phone number is required.";
  if (/[^\d\s\-().]/.test(String(raw))) return "Phone number can only contain digits, spaces and dashes.";
  const [min, max] = country?.phone || [7, 14];
  if (digits.length < min || digits.length > max) {
    const range = min === max ? `${min} digits` : `${min}–${max} digits`;
    return `Enter ${range} for ${country?.name || "this country"}, without the country code.`;
  }
  return "";
}

/** Compose the value saved to the database, e.g. "+92 3001234567". */
export const formatPhone = (country, national) => `+${country.dial} ${cleanNational(national, country)}`;

/** Digits-only form used to detect duplicate numbers across formats. */
export const phoneKey = (raw) => String(raw || "").replace(/\D/g, "");
