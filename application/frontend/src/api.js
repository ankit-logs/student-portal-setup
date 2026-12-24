export const CURRENCY = "₹";
export const money = (n) => CURRENCY + Number(n || 0).toLocaleString("en-IN");
export const dateOf = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
export const stamp = (d) => (d ? new Date(d).toLocaleString() : "");

export async function api(url, options = {}) {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) { location.replace("/login.html"); throw new Error("Please sign in."); }
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
    return data;
}
export const send = (url, method, body) => api(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
// Which backend service owns each resource.
const SERVICE = {
    students: "auth", register: "registration", registrations: "registration", timetable: "timetable",
    library: "library", loans: "library", borrow: "library", return: "library", results: "result",
    fees: "fee", announcements: "announcement", tickets: "support", stats: "dashboard"
};
export const portal = (resource) => api(`/api/${SERVICE[resource]}/student?resource=${resource}`);
export const portalPost = (resource, body) => send(`/api/${SERVICE[resource]}/student?resource=${resource}`, "POST", body);
export const staff = (method, resource, id, body) => send(`/api/${SERVICE[resource]}/admin?resource=${resource}${id ? `&id=${id}` : ""}`, method, body);
