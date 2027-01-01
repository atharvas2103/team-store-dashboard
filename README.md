# Team Store Dashboard

A responsive product management dashboard built for the Synovative Entertainment developer assignment using semantic HTML, Tailwind CSS, custom CSS, and vanilla JavaScript ES modules. Data and authentication use the public [DummyJSON API](https://dummyjson.com/docs).

## Features

- Login form with required-field validation, loading feedback, and API error messages.
- Access and refresh token handling; bearer token sent to `/auth/me` and protected profile is checked on app load.
- Session data stored in `sessionStorage` and cleared on logout. (This is a frontend-only demo; see security note below.)
- Role-aware interface: all roles can view/search/filter products; moderator/admin can add and edit; admin can delete and view team members.
- Product list, debounced search, category filter, sorting, pagination, add/edit modal, delete confirmation.
- Loading, empty, and error states; responsive mobile/tablet/desktop layout; dark mode.
- Shared API helper in `js/api.js`; JavaScript split into ES modules.

## Run locally

1. Download or clone this repository.
2. Open the folder in VS Code.
3. Start a local static server. For example, install/use the VS Code **Live Server** extension and choose **Open with Live Server** on `login.html`, or run `python -m http.server 5500` from this directory.
4. Open `http://localhost:5500/login.html`.

Do not open the HTML file directly with `file://`; ES modules require a local HTTP server.

## Test login

The assignment allows any credentials from `https://dummyjson.com/users`. Example account:

- Username: `emilys`
- Password: `emilyspass`

Other test accounts and their roles can be found at https://dummyjson.com/users. The dashboard reads the authenticated user's role from the user record and falls back to `user` if a role cannot be resolved.

## API routes used

- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/refresh`
- `GET /products`, `GET /products/search?q=`, `GET /products/category/:category`, `GET /products/category-list`
- `POST /products/add`, `PUT /products/:id`, `DELETE /products/:id`
- `GET /users`

## Important API limitation

DummyJSON simulates product create, update, and delete requests. It returns a response but does not persist the changes on its server. This UI updates the current in-memory product list from the API response as requested. A full reload may restore the original server data.

## Authorization and security note

The role checks in this assignment control what the frontend displays. They are not secure authorization. Users can inspect or modify browser JavaScript and call public API endpoints directly. In a production application, a trusted backend must validate the session and enforce each role permission on every protected request. Tokens in browser storage are also accessible to JavaScript; production authentication should use appropriately configured `HttpOnly`, `Secure`, and `SameSite` cookies, ideally with a backend-for-frontend.

## Known gaps

- DummyJSON write operations are simulated and are not persisted.
- The assignment API is public and does not provide server-enforced custom roles/permissions for this dashboard.
- Tailwind is loaded from its CDN for quick setup; a production deployment should use the Tailwind build process.
- The provided sample login is for demonstration; use any valid DummyJSON user credentials.

## Walkthrough outline (10 minutes)

1. Sign in and explain validation, token storage, and `/auth/me`.
2. Show the products list, category filter, debounced search, sorting, and pagination.
3. Explain the shared API helper and loading/error/empty states.
4. Sign in as a moderator to show add/edit and the absence of delete/team navigation.
5. Sign in as an admin to show delete confirmation and team member list.
6. Explain DummyJSON's simulated writes and why production authorization must be server-side.



## Screenshots

### Screenshot 1
![team member page](screenshots/%7B824C4B57-B698-4222-8F5A-CBB44D948220%7D.png)

### Screenshot 2
![login page](screenshots/%7B97CC6136-6734-482E-893D-2CD93E8C999E%7D.png)

### Screenshot 3
![edit product](screenshots/%7BDE6A864A-A12B-4147-9CA7-61FE4276B2B1%7D.png)

### Screenshot 4
![add product](screenshots/%7BE053CA5E-9499-4C0E-B012-C35B072AE239%7D.png)

### Screenshot 5
![products page](screenshots/%7BE212E258-60C3-4C64-AF4B-1499A7326BF0%7D.png)

