/**
 * @file Countries offered in the checkout address form. Orders store the English name (as Mexico
 * orders always have), so existing order pages, exports and admin screens keep working unchanged.
 * Covers Europe, North, Central and South America, the Caribbean, the Middle East, Central,
 * South, East and Southeast Asia and Oceania. African countries are deliberately not offered, nor
 * are embargoed destinations (Cuba, Iran, North Korea, Syria, Russia, Belarus, Afghanistan).
 * Each code has a flag in public/flags.
 */

export type Country = { code: string; en: string; es: string };

export const COUNTRIES: Country[] = [
  // North America
  { code: "US", en: "United States", es: "Estados Unidos" },
  { code: "CA", en: "Canada", es: "Canadá" },
  { code: "MX", en: "Mexico", es: "México" },
  { code: "BM", en: "Bermuda", es: "Bermudas" },
  { code: "GL", en: "Greenland", es: "Groenlandia" },
  { code: "PM", en: "Saint Pierre and Miquelon", es: "San Pedro y Miquelón" },
  // Central America & Caribbean
  { code: "GT", en: "Guatemala", es: "Guatemala" },
  { code: "BZ", en: "Belize", es: "Belice" },
  { code: "SV", en: "El Salvador", es: "El Salvador" },
  { code: "HN", en: "Honduras", es: "Honduras" },
  { code: "NI", en: "Nicaragua", es: "Nicaragua" },
  { code: "CR", en: "Costa Rica", es: "Costa Rica" },
  { code: "PA", en: "Panama", es: "Panamá" },
  { code: "AG", en: "Antigua and Barbuda", es: "Antigua y Barbuda" },
  { code: "AI", en: "Anguilla", es: "Anguila" },
  { code: "AW", en: "Aruba", es: "Aruba" },
  { code: "BB", en: "Barbados", es: "Barbados" },
  { code: "BS", en: "Bahamas", es: "Bahamas" },
  { code: "CW", en: "Curaçao", es: "Curazao" },
  { code: "DM", en: "Dominica", es: "Dominica" },
  { code: "DO", en: "Dominican Republic", es: "República Dominicana" },
  { code: "GD", en: "Grenada", es: "Granada" },
  { code: "GP", en: "Guadeloupe", es: "Guadalupe" },
  { code: "HT", en: "Haiti", es: "Haití" },
  { code: "JM", en: "Jamaica", es: "Jamaica" },
  { code: "KN", en: "Saint Kitts and Nevis", es: "San Cristóbal y Nieves" },
  { code: "KY", en: "Cayman Islands", es: "Islas Caimán" },
  { code: "LC", en: "Saint Lucia", es: "Santa Lucía" },
  { code: "MF", en: "Saint Martin", es: "San Martín" },
  { code: "BL", en: "Saint Barthélemy", es: "San Bartolomé" },
  { code: "MQ", en: "Martinique", es: "Martinica" },
  { code: "MS", en: "Montserrat", es: "Montserrat" },
  { code: "PR", en: "Puerto Rico", es: "Puerto Rico" },
  { code: "SX", en: "Sint Maarten", es: "Sint Maarten" },
  { code: "TC", en: "Turks and Caicos Islands", es: "Islas Turcas y Caicos" },
  { code: "TT", en: "Trinidad and Tobago", es: "Trinidad y Tobago" },
  { code: "VC", en: "Saint Vincent and the Grenadines", es: "San Vicente y las Granadinas" },
  { code: "VG", en: "British Virgin Islands", es: "Islas Vírgenes Británicas" },
  { code: "VI", en: "U.S. Virgin Islands", es: "Islas Vírgenes de EE. UU." },
  // South America
  { code: "AR", en: "Argentina", es: "Argentina" },
  { code: "BO", en: "Bolivia", es: "Bolivia" },
  { code: "BR", en: "Brazil", es: "Brasil" },
  { code: "CL", en: "Chile", es: "Chile" },
  { code: "CO", en: "Colombia", es: "Colombia" },
  { code: "EC", en: "Ecuador", es: "Ecuador" },
  { code: "FK", en: "Falkland Islands", es: "Islas Malvinas" },
  { code: "GF", en: "French Guiana", es: "Guayana Francesa" },
  { code: "GY", en: "Guyana", es: "Guyana" },
  { code: "PE", en: "Peru", es: "Perú" },
  { code: "PY", en: "Paraguay", es: "Paraguay" },
  { code: "SR", en: "Suriname", es: "Surinam" },
  { code: "UY", en: "Uruguay", es: "Uruguay" },
  { code: "VE", en: "Venezuela", es: "Venezuela" },
  // Europe
  { code: "AD", en: "Andorra", es: "Andorra" },
  { code: "AL", en: "Albania", es: "Albania" },
  { code: "AT", en: "Austria", es: "Austria" },
  { code: "BA", en: "Bosnia and Herzegovina", es: "Bosnia y Herzegovina" },
  { code: "BE", en: "Belgium", es: "Bélgica" },
  { code: "BG", en: "Bulgaria", es: "Bulgaria" },
  { code: "CH", en: "Switzerland", es: "Suiza" },
  { code: "CY", en: "Cyprus", es: "Chipre" },
  { code: "CZ", en: "Czech Republic", es: "República Checa" },
  { code: "DE", en: "Germany", es: "Alemania" },
  { code: "DK", en: "Denmark", es: "Dinamarca" },
  { code: "EE", en: "Estonia", es: "Estonia" },
  { code: "ES", en: "Spain", es: "España" },
  { code: "FI", en: "Finland", es: "Finlandia" },
  { code: "FO", en: "Faroe Islands", es: "Islas Feroe" },
  { code: "FR", en: "France", es: "Francia" },
  { code: "GB", en: "United Kingdom", es: "Reino Unido" },
  { code: "GG", en: "Guernsey", es: "Guernesey" },
  { code: "GI", en: "Gibraltar", es: "Gibraltar" },
  { code: "GR", en: "Greece", es: "Grecia" },
  { code: "HR", en: "Croatia", es: "Croacia" },
  { code: "HU", en: "Hungary", es: "Hungría" },
  { code: "IE", en: "Ireland", es: "Irlanda" },
  { code: "IM", en: "Isle of Man", es: "Isla de Man" },
  { code: "IS", en: "Iceland", es: "Islandia" },
  { code: "IT", en: "Italy", es: "Italia" },
  { code: "JE", en: "Jersey", es: "Jersey" },
  { code: "LI", en: "Liechtenstein", es: "Liechtenstein" },
  { code: "LT", en: "Lithuania", es: "Lituania" },
  { code: "LU", en: "Luxembourg", es: "Luxemburgo" },
  { code: "LV", en: "Latvia", es: "Letonia" },
  { code: "MC", en: "Monaco", es: "Mónaco" },
  { code: "MD", en: "Moldova", es: "Moldavia" },
  { code: "ME", en: "Montenegro", es: "Montenegro" },
  { code: "MK", en: "North Macedonia", es: "Macedonia del Norte" },
  { code: "MT", en: "Malta", es: "Malta" },
  { code: "NL", en: "Netherlands", es: "Países Bajos" },
  { code: "NO", en: "Norway", es: "Noruega" },
  { code: "PL", en: "Poland", es: "Polonia" },
  { code: "PT", en: "Portugal", es: "Portugal" },
  { code: "RO", en: "Romania", es: "Rumania" },
  { code: "RS", en: "Serbia", es: "Serbia" },
  { code: "SE", en: "Sweden", es: "Suecia" },
  { code: "SI", en: "Slovenia", es: "Eslovenia" },
  { code: "SK", en: "Slovakia", es: "Eslovaquia" },
  { code: "SM", en: "San Marino", es: "San Marino" },
  { code: "UA", en: "Ukraine", es: "Ucrania" },
  { code: "VA", en: "Vatican City", es: "Ciudad del Vaticano" },
  { code: "XK", en: "Kosovo", es: "Kosovo" },
  // Middle East & Caucasus
  { code: "AE", en: "United Arab Emirates", es: "Emiratos Árabes Unidos" },
  { code: "AM", en: "Armenia", es: "Armenia" },
  { code: "AZ", en: "Azerbaijan", es: "Azerbaiyán" },
  { code: "BH", en: "Bahrain", es: "Baréin" },
  { code: "GE", en: "Georgia", es: "Georgia" },
  { code: "IL", en: "Israel", es: "Israel" },
  { code: "IQ", en: "Iraq", es: "Irak" },
  { code: "JO", en: "Jordan", es: "Jordania" },
  { code: "KW", en: "Kuwait", es: "Kuwait" },
  { code: "LB", en: "Lebanon", es: "Líbano" },
  { code: "OM", en: "Oman", es: "Omán" },
  { code: "PS", en: "Palestine", es: "Palestina" },
  { code: "QA", en: "Qatar", es: "Catar" },
  { code: "SA", en: "Saudi Arabia", es: "Arabia Saudita" },
  { code: "TR", en: "Turkey", es: "Turquía" },
  { code: "YE", en: "Yemen", es: "Yemen" },
  // Central & South Asia
  { code: "KZ", en: "Kazakhstan", es: "Kazajistán" },
  { code: "KG", en: "Kyrgyzstan", es: "Kirguistán" },
  { code: "TJ", en: "Tajikistan", es: "Tayikistán" },
  { code: "TM", en: "Turkmenistan", es: "Turkmenistán" },
  { code: "UZ", en: "Uzbekistan", es: "Uzbekistán" },
  { code: "BD", en: "Bangladesh", es: "Bangladés" },
  { code: "BT", en: "Bhutan", es: "Bután" },
  { code: "IN", en: "India", es: "India" },
  { code: "LK", en: "Sri Lanka", es: "Sri Lanka" },
  { code: "MV", en: "Maldives", es: "Maldivas" },
  { code: "NP", en: "Nepal", es: "Nepal" },
  { code: "PK", en: "Pakistan", es: "Pakistán" },
  // East & Southeast Asia
  { code: "CN", en: "China", es: "China" },
  { code: "HK", en: "Hong Kong", es: "Hong Kong" },
  { code: "MO", en: "Macau", es: "Macao" },
  { code: "JP", en: "Japan", es: "Japón" },
  { code: "KR", en: "South Korea", es: "Corea del Sur" },
  { code: "MN", en: "Mongolia", es: "Mongolia" },
  { code: "TW", en: "Taiwan", es: "Taiwán" },
  { code: "BN", en: "Brunei", es: "Brunéi" },
  { code: "KH", en: "Cambodia", es: "Camboya" },
  { code: "ID", en: "Indonesia", es: "Indonesia" },
  { code: "LA", en: "Laos", es: "Laos" },
  { code: "MM", en: "Myanmar", es: "Myanmar" },
  { code: "MY", en: "Malaysia", es: "Malasia" },
  { code: "PH", en: "Philippines", es: "Filipinas" },
  { code: "SG", en: "Singapore", es: "Singapur" },
  { code: "TH", en: "Thailand", es: "Tailandia" },
  { code: "TL", en: "Timor-Leste", es: "Timor Oriental" },
  { code: "VN", en: "Vietnam", es: "Vietnam" },
  // Oceania
  { code: "AU", en: "Australia", es: "Australia" },
  { code: "NZ", en: "New Zealand", es: "Nueva Zelanda" },
  { code: "FJ", en: "Fiji", es: "Fiyi" },
  { code: "PG", en: "Papua New Guinea", es: "Papúa Nueva Guinea" },
  { code: "SB", en: "Solomon Islands", es: "Islas Salomón" },
  { code: "VU", en: "Vanuatu", es: "Vanuatu" },
  { code: "WS", en: "Samoa", es: "Samoa" },
  { code: "TO", en: "Tonga", es: "Tonga" },
  { code: "KI", en: "Kiribati", es: "Kiribati" },
  { code: "TV", en: "Tuvalu", es: "Tuvalu" },
  { code: "NR", en: "Nauru", es: "Nauru" },
  { code: "PW", en: "Palau", es: "Palaos" },
  { code: "FM", en: "Micronesia", es: "Micronesia" },
  { code: "MH", en: "Marshall Islands", es: "Islas Marshall" },
  { code: "NC", en: "New Caledonia", es: "Nueva Caledonia" },
  { code: "PF", en: "French Polynesia", es: "Polinesia Francesa" },
  { code: "GU", en: "Guam", es: "Guam" },
  { code: "AS", en: "American Samoa", es: "Samoa Americana" },
  { code: "MP", en: "Northern Mariana Islands", es: "Islas Marianas del Norte" },
  { code: "CK", en: "Cook Islands", es: "Islas Cook" },
];

/** The list sorted by name in the page language. */
export function countryOptions(locale: "en" | "es") {
  return [...COUNTRIES].sort((a, b) => a[locale].localeCompare(b[locale], locale));
}

/** Looks a submitted value up by English name, Spanish name or ISO code. */
export function findCountry(value: string) {
  const v = value.trim().toLowerCase();
  return COUNTRIES.find(
    (c) => c.en.toLowerCase() === v || c.es.toLowerCase() === v || c.code.toLowerCase() === v,
  );
}

/** Mexico and the United States use 5-digit postal codes; the checkout checks those two. */
export function postalCodeOk(countryCode: string | undefined, postal: string) {
  const p = postal.trim();
  if (countryCode === "MX") return /^\d{5}$/.test(p);
  if (countryCode === "US") return /^\d{5}(-\d{4})?$/.test(p);
  return p.length >= 2 && p.length <= 12;
}

/**
 * Orders shipping outside the United States (Mexico included) wait for our team to confirm
 * transport and import costs before payment.
 */
export function pendingTransportCosts(shipCountry: string) {
  return (findCountry(shipCountry)?.code ?? "US") !== "US";
}
