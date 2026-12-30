// Sample sandboxed QuickJS OTA extractor for YouTube.
// Runs inside rquickjs with ONLY `http_fetch(url, headersJson)` exposed.
function extract(url, optionsJson) {
  var match = url.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/);
  if (!match) {
    throw new Error("Invalid YouTube URL");
  }
  var id = match[1];
  var raw = http_fetch(
    "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(url),
    JSON.stringify({ "User-Agent": "Hameli-OTA/1.0" })
  );
  var meta = raw ? JSON.parse(raw) : {};
  // Defer actual stream resolution to native Rust when full player response is needed,
  // or return extracted stream info when updated endpoint is configured here.
  throw new Error("Sample OTA script ready; falling back to native InnerTube for " + (meta.title || id));
}
