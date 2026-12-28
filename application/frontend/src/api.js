export const CURRENCY = "₹";

export const money = (n) =>
    CURRENCY + Number(n || 0).toLocaleString("en-IN");

export const dateOf = (d) =>
    d
        ? new Date(d).toLocaleDateString(undefined, {
              day: "numeric",
              month: "short",
              year: "numeric"
          })
        : "";

export const stamp = (d) =>
    d ? new Date(d).toLocaleString() : "";

// Common API handler
export async function api(url, options = {}) {
    const response = await fetch(url, options);

    const data = await response.json().catch(() => null);

    if (response.status === 401) {
        location.replace("/login.html");
        throw new Error("Please sign in.");
    }

    if (!response.ok) {
        throw new Error(data?.error || `Request failed: ${response.status}`);
    }

    // A web page instead of JSON means the request never reached the backend.
    if (!data) {
        throw new Error("The server did not return data. Check the /api routing.");
    }

    return data;
}

// POST, PATCH, DELETE requests
export const send = (url, method, body) =>
    api(url, {
        method,
        headers: {
            "Content-Type": "application/json"
        },
        body: body !== undefined ? JSON.stringify(body) : undefined
    });

// Backend service mapping
const SERVICE = {
    students: "auth",
    register: "registration",
    registrations: "registration",
    timetable: "timetable",
    library: "library",
    loans: "library",
    borrow: "library",
    return: "library",
    results: "result",
    fees: "fee",
    announcements: "announcement",
    tickets: "support",
    stats: "dashboard"
};

// Validate resource names
const getService = (resource) => {
    const service = SERVICE[resource];

    if (!service) {
        throw new Error(`Unknown API resource: ${resource}`);
    }

    return service;
};

// Student portal GET
export const portal = (resource) =>
    api(`/api/${getService(resource)}/student?resource=${encodeURIComponent(resource)}`);

// Student portal POST
export const portalPost = (resource, body) =>
    send(
        `/api/${getService(resource)}/student?resource=${encodeURIComponent(resource)}`,
        "POST",
        body
    );

// Admin requests
export const staff = (method, resource, id, body) =>
    send(
        `/api/${getService(resource)}/admin?resource=${encodeURIComponent(resource)}${id ? `&id=${encodeURIComponent(id)}` : ""}`,
        method,
        body
    );
