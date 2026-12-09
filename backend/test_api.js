const http = require('http');

console.log("Fetching pending lands...");

http.get('http://localhost:3000/api/lands/admin/pending-lands', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
        console.log("Status Code:", res.statusCode);
        try {
            const parsed = JSON.parse(data);
            console.log("Pending Lands:", JSON.stringify(parsed, null, 2));
        } catch (e) {
            console.log("Raw Response:", data);
        }
    });
}).on("error", (err) => {
    console.log("Error: " + err.message);
});
