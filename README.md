# VISION — Movie Show Ticket Booking

A cinema ticket booking web app that lets you **preview the screen view from your seat in real-time 3D** before you book. Built with HTML5, CSS3, Canvas and vanilla JavaScript, with no build step or external dependencies.

## Demo

[https://github.com/user-attachments/assets/videos/demo.mp4](https://github.com/user-attachments/assets/b42cbd50-e4ad-4550-95a3-e548dc426a15)




## Screenshots

| Login | Movies Gallery |
|---|---|
| ![Sign-in screen](assets/screenshots/login.png) | ![Movies gallery](assets/screenshots/movies.png) |
| **3D Seat View** | **Digital Movie Pass** |
| ![3D auditorium view](assets/screenshots/overview-3d.png) | ![Digital movie pass with QR code](assets/screenshots/digital-pass.png) |

## Features

- **3D seat preview:** animated camera fly-ins, drag to look around, and an overview mode with sightline cone.
- **Seat insights:** sightline score, screen fill, neck tilt, viewing angle and distance for every seat.
- **Smart seat picking:** sightline heatmap, best-view finder and side-by-side seat comparison.
- **Booking flow:** login or guest access, format filters, concessions and checkout.
- **Digital pass:** QR code, booking history and PNG download.

## Ticket Pricing

| Seat | Price |
|---|---|
| Standard | ₹250 |
| Prime | ₹380 |
| VIP Lounger | ₹550 |
| Accessible | ₹250 |

A convenience fee of ₹29 per seat applies.

## Run Locally

```bash
git clone https://github.com/Aagaz-Sanjari/vision-movie-booking.git
cd vision-movie-booking
python -m http.server 8090
```

Open `http://localhost:8090` in your browser.

## Project Structure

```text
├── index.html            # App screens and modals
├── styles.css            # Theme, layout and animations
├── assets/screenshots/   # README images
└── src/
    ├── data.js           # Movies, seat geometry and sightline math
    ├── posters.js        # Posters and animated screen visuals
    ├── theater3d.js      # Canvas 3D renderer and camera
    └── app.js            # Routing, seat map, checkout and pass
```

## Author

[Aagaz Sanjari](https://github.com/Aagaz-Sanjari)
