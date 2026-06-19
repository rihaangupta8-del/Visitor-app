const getApiBaseUrl = () => {
  const visitorLinkApi =
    new URLSearchParams(window.location.search)
      .get("apiBase")
      ?.trim();

  if (
    visitorLinkApi &&
    /^https?:\/\/[^/]+(?::\d+)?$/i.test(visitorLinkApi)
  ) {
    return visitorLinkApi.replace(/\/$/, "");
  }

  if (process.env.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL.replace(/\/$/, "");
  }

  if (window.location.hostname === "localhost") {
    return "http://localhost:8000";
  }

  const isPrivateNetwork =
    /^192\.168\./.test(window.location.hostname) ||
    /^10\./.test(window.location.hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(window.location.hostname);

  if (isPrivateNetwork) {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }

  return window.location.origin;
};

export const API = getApiBaseUrl();

export const getJson = async (url, options = {}) => {
  let response;

  try {
    response = await fetch(url, options);
  } catch (error) {
    throw new Error(
      `Backend is not reachable at ${API}. Start the server from the copied project folder.`
    );
  }

  const contentType =
    response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    const text =
      await response.text();

    throw new Error(
      text.startsWith("<!DOCTYPE") || text.startsWith("<html")
        ? "Backend route not found. Restart the updated server from the copied project folder."
        : text || "Backend returned a non-JSON response"
    );
  }

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }

  return data;
};
