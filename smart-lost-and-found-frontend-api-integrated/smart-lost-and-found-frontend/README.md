# Smart Lost and Found Management System — Frontend

A responsive HTML, CSS and vanilla JavaScript frontend for the university group project.

## Run in VS Code
1. Extract the ZIP file.
2. Open the `smart-lost-and-found-frontend` folder in VS Code.
3. Install the **Live Server** extension (or use another local static server).
4. Right-click `index.html` and choose **Open with Live Server**.

You can also open `index.html` directly in a browser, but a local server is recommended.

## Included pages
- Home
- Register and login
- Student dashboard
- Report lost item
- Report found item
- Browse/search/filter reports
- Item details
- Submit ownership claim
- Administrator dashboard

## Connect to Veronicah's Flask backend
The frontend is configured to use `http://127.0.0.1:5000` and the API routes supplied by the backend developer. Open `js/api.js` to review the integration.

Implemented routes:
- `POST /api/auth/register` — sends name, email, password and phone.
- `POST /api/auth/login` — saves the returned token in localStorage and sends it as a Bearer token on later requests.
- `POST /api/lost-items` and `GET /api/lost-items` — lost reports.
- `POST /api/found-items` and `GET /api/found-items` — found reports.
- `POST /api/claims` — sends `found_item_id` and `proof_description`.
- `GET /api/admin/claims` and `PUT /api/admin/claims/:id` — claim review.

The API contract supplied does not include endpoints for a user's personal claims, retrieving a single item directly, or updating an item's status. The frontend works around item details by searching the lost/found lists. Personal-claim history and status editing remain unavailable until the backend adds routes for them.

## Run locally
1. Start Veronicah's Flask backend on `http://127.0.0.1:5000`.
2. Ensure the backend enables CORS for the Live Server origin (commonly `http://127.0.0.1:5500`).
3. Open this folder in VS Code and start Live Server from `index.html`.
4. Register a user, log in, and test reporting, browsing, claiming and admin claim review.

If requests fail in the browser, check the Flask terminal and browser Developer Tools → Console/Network. The backend must accept the `Authorization: Bearer <token>` header; confirm the exact token response and user object shape with Veronicah.

## Suggested Git workflow
Create a separate branch named `feature/frontend-kelvin`, commit your frontend changes, and push it to the shared GitHub repository. Do not push to `feature/backend`.

## Important project-scope decisions
- No AI matching, GPS tracking, live chat, SMS, mobile app, payments, or facial recognition.
- Students can report both lost and found items using one account.
- The public browse page displays reports; ownership claims are submitted against found-item reports.
- The administrator reviews ownership claims. Item-status editing requires an additional backend endpoint.
- Image upload is not included in this first frontend version.

