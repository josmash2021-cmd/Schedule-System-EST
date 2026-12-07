/* Estados de EE. UU. (código de 2 letras → nombre en español y su punto
   central aproximado). Lo usa "En vivo": el panel muestra el ESTADO de cada
   visita (la ciudad que da la IP suele fallar; el estado casi nunca) y, si
   la visita no trae su punto, se pinta en el centro de su estado. */
const E = {
  AL: ['Alabama', 32.807, -86.791], AK: ['Alaska', 61.371, -152.404], AZ: ['Arizona', 33.730, -111.431],
  AR: ['Arkansas', 34.970, -92.373], CA: ['California', 36.116, -119.682], CO: ['Colorado', 39.060, -105.311],
  CT: ['Connecticut', 41.598, -72.755], DE: ['Delaware', 39.319, -75.507], DC: ['Washington D. C.', 38.897, -77.027],
  FL: ['Florida', 27.766, -81.687], GA: ['Georgia', 33.041, -83.643], HI: ['Hawái', 21.094, -157.498],
  ID: ['Idaho', 44.240, -114.479], IL: ['Illinois', 40.349, -88.986], IN: ['Indiana', 39.849, -86.258],
  IA: ['Iowa', 42.012, -93.211], KS: ['Kansas', 38.527, -96.726], KY: ['Kentucky', 37.668, -84.670],
  LA: ['Luisiana', 31.170, -91.868], ME: ['Maine', 44.694, -69.382], MD: ['Maryland', 39.064, -76.802],
  MA: ['Massachusetts', 42.230, -71.530], MI: ['Míchigan', 43.327, -84.536], MN: ['Minnesota', 45.694, -93.900],
  MS: ['Misisipi', 32.742, -89.679], MO: ['Misuri', 38.456, -92.288], MT: ['Montana', 46.922, -110.454],
  NE: ['Nebraska', 41.125, -98.268], NV: ['Nevada', 38.314, -117.055], NH: ['Nuevo Hampshire', 43.452, -71.564],
  NJ: ['Nueva Jersey', 40.299, -74.521], NM: ['Nuevo México', 34.841, -106.248], NY: ['Nueva York', 42.166, -74.948],
  NC: ['Carolina del Norte', 35.630, -79.806], ND: ['Dakota del Norte', 47.529, -99.784], OH: ['Ohio', 40.389, -82.765],
  OK: ['Oklahoma', 35.565, -96.929], OR: ['Oregón', 44.572, -122.071], PA: ['Pensilvania', 40.591, -77.210],
  RI: ['Rhode Island', 41.681, -71.512], SC: ['Carolina del Sur', 33.857, -80.945], SD: ['Dakota del Sur', 44.300, -99.439],
  TN: ['Tennessee', 35.748, -86.692], TX: ['Texas', 31.054, -97.563], UT: ['Utah', 40.150, -111.862],
  VT: ['Vermont', 44.046, -72.711], VA: ['Virginia', 37.769, -78.170], WA: ['Washington', 47.401, -121.490],
  WV: ['Virginia Occidental', 38.491, -80.954], WI: ['Wisconsin', 44.269, -89.617], WY: ['Wyoming', 42.756, -107.302],
  PR: ['Puerto Rico', 18.221, -66.590],
};

// { nombre, lat, lon } del estado, o null si no es un estado conocido.
function estadoUS(pais, region) {
  if (pais !== 'US' && pais !== 'PR') return null;
  const k = pais === 'PR' ? 'PR' : String(region || '').toUpperCase();
  const e = E[k];
  return e ? { codigo: k, nombre: e[0], lat: e[1], lon: e[2] } : null;
}

module.exports = { estadoUS };
