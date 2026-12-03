export async function request(base, profile, path, { method = 'GET', body, signal, binary = false } = {}) {
  const headers = { Authorization: `Bearer ${profile.token}` };
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(new URL(`/v1${path}`, base), {
    method, headers, body: body && JSON.stringify(body), signal,
  });
  if (!response.ok) {
    const error = new Error((await response.text()).trim());
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  return binary ? response.blob() : response.json();
}
