3D Parking Garage Simulation

A 3D parking garage simulation built using JavaScript, HTML, CSS, and WebGL.

The project simulates a parking garage where cars can enter, park in available spaces, and leave through a designated exit.

Features

- 3D garage environment rendered using WebGL.
- Six parking spaces arranged in two rows.
- Clear entrance and exit gates.
- Animated car movement and parking.
- Automatic parking space management.
- Add and remove cars.
- Reset the simulation.
- Real-time dashboard showing:
  - Total parking spaces.
  - Empty spaces.
  - Occupied spaces.
  - Cars currently inside.
  - Total cars.
- Interactive camera controls.
- Mouse and touch support for rotation and zoom.
- Responsive interface for different screen sizes.

Technologies Used

- HTML5
- CSS3
- JavaScript
- WebGL

No external libraries are required.

Project Structure

3D-Parking-Garage/
│
├── index.html   # Main HTML page
├── style.css    # Interface styling
├── app.js       # Main application and user interaction
├── core.js      # WebGL setup and mathematical functions
├── world.js     # Garage environment and parking spaces
├── car.js       # Car models and movement
└── sim.js       # Parking simulation logic

How to Run

1. Download or clone this repository.
2. Open the project folder.
3. Open "index.html" in a modern web browser.
4. The simulation will start automatically.

Controls

- Drag: Rotate the camera.
- Mouse Wheel: Zoom in and out.
- Touch / Pinch: Rotate and zoom on mobile devices.
- Click an empty parking space: Add a car.
- Click a parked car: Remove it.
- Add Car: Add a car to an available space.
- Remove Car: Remove a parked car.
- Reset Simulation: Restart the simulation.

Project Goal

The goal of this project is to demonstrate basic 3D graphics, WebGL rendering, object transformations, animation, and simulation logic through an interactive parking garage.

---

Developed as an educational project.
