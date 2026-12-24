// What the admin can do in dashboard-service


module.exports = {
    stats: {
        fields: {},
        list: (sql) => sql`SELECT
            (SELECT COUNT(*) FROM registrations) AS registrations,
            (SELECT COUNT(*) FROM registrations WHERE status = 'new') AS new_registrations,
            (SELECT COUNT(*) FROM students) AS students,
            (SELECT COUNT(*) FROM support_tickets WHERE status = 'open') AS open_tickets,
            (SELECT COUNT(*) FROM library_items) AS library_items,
            (SELECT COUNT(*) FROM loans WHERE returned_at IS NULL) AS active_loans,
            (SELECT COALESCE(SUM(amount), 0) FROM fees WHERE status = 'due') AS fees_due`
    }
};
