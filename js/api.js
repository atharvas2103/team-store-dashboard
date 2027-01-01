
const BASE_URL = 'https://dummyjson.com';

let refreshPromise = null;

/* =========================================
   REFRESH ACCESS TOKEN
========================================= */

async function refreshAccessToken() {
  const refreshToken = sessionStorage.getItem('teamstore_refresh');

  if (!refreshToken) {
    throw new Error('Session expired. Please sign in again.');
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          refreshToken,
          expiresInMins: 30
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.accessToken) {
        throw new Error('Session expired. Please sign in again.');
      }

      sessionStorage.setItem(
        'teamstore_access',
        data.accessToken
      );

      if (data.refreshToken) {
        sessionStorage.setItem(
          'teamstore_refresh',
          data.refreshToken
        );
      }

      return data.accessToken;

    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

/* =========================================
   COMMON API REQUEST
========================================= */

export async function apiRequest(
  path,
  {
    method = 'GET',
    body,
    token,
    headers = {},
    ...options
  } = {}
) {

  const makeRequest = accessToken => {
    const requestHeaders = { ...headers };

    if (body !== undefined) {
      requestHeaders['Content-Type'] = 'application/json';
    }

    if (accessToken) {
      requestHeaders.Authorization = `Bearer ${accessToken}`;
    }

    return fetch(`${BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      ...options
    });
  };

  let accessToken =
    token || sessionStorage.getItem('teamstore_access');

  let response = await makeRequest(accessToken);

  // Handle expired access token
  if (
    response.status === 401 &&
    path !== '/auth/refresh' &&
    path !== '/auth/login'
  ) {
    try {
      accessToken = await refreshAccessToken();
      response = await makeRequest(accessToken);

    } catch (error) {
      sessionStorage.removeItem('teamstore_access');
      sessionStorage.removeItem('teamstore_refresh');
      sessionStorage.removeItem('teamstore_profile');

      location.replace('login.html');

      throw error;
    }
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message ||
      data.error ||
      `Request failed (${response.status})`
    );

    error.status = response.status;

    throw error;
  }

  return data;
}

/* =========================================
   API METHODS
========================================= */

export const api = {

  // Authentication
  login: credentials =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: {
        ...credentials,
        expiresInMins: 30
      }
    }),

  me: token =>
    apiRequest('/auth/me', { token }),

  refresh: refreshToken =>
    apiRequest('/auth/refresh', {
      method: 'POST',
      body: {
        refreshToken,
        expiresInMins: 30
      }
    }),

  // Products
  products: (limit = 10, skip = 0) =>
    apiRequest(`/products?limit=${limit}&skip=${skip}`),

  searchProducts: (query, limit = 10, skip = 0) =>
    apiRequest(
      `/products/search?q=${encodeURIComponent(query)}&limit=${limit}&skip=${skip}`
    ),

  categories: () =>
    apiRequest('/products/category-list'),

  addProduct: body =>
    apiRequest('/products/add', {
      method: 'POST',
      body
    }),

  updateProduct: (id, body) =>
    apiRequest(`/products/${id}`, {
      method: 'PUT',
      body
    }),

  deleteProduct: id =>
    apiRequest(`/products/${id}`, {
      method: 'DELETE'
    }),

  // Update user
  updateUser: (id, body) =>
    apiRequest(`/users/${id}`, {
      method: 'PUT',
      body
    }),

  // Team members
  users: () =>
    apiRequest(
      '/users?limit=100&select=id,firstName,lastName,email,username,role,image'
    )

};
