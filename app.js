"use strict";

const telegramApp = window.Telegram && window.Telegram.WebApp;
if (telegramApp) {
  telegramApp.ready();
  telegramApp.expand();
}

const screens = Array.from(document.querySelectorAll(".screen"));
const navigationButtons = Array.from(document.querySelectorAll(".nav-button"));

for (const button of navigationButtons) {
  button.addEventListener("click", () => {
    const activeScreen = button.dataset.screen;
    for (const screen of screens) {
      const selected = screen.id === `screen-${activeScreen}`;
      screen.hidden = !selected;
      screen.classList.toggle("is-active", selected);
    }

    for (const navButton of navigationButtons) {
      const selected = navButton === button;
      navButton.classList.toggle("is-active", selected);
      if (selected) {
        navButton.setAttribute("aria-current", "page");
      } else {
        navButton.removeAttribute("aria-current");
      }
    }
  });
}

const pixelGrid = document.getElementById("pixel-grid");
const brushColor = document.getElementById("brush-color");
const pixelColors = new Array(32 * 16).fill("#111827");

for (let index = 0; index < pixelColors.length; index += 1) {
  const pixel = document.createElement("button");
  pixel.type = "button";
  pixel.className = "pixel";
  pixel.dataset.index = String(index);
  pixel.setAttribute("role", "gridcell");
  pixel.setAttribute(
    "aria-label",
    `Пиксель ${index % 32 + 1}, строка ${Math.floor(index / 32) + 1}`
  );
  pixelGrid.append(pixel);
}

pixelGrid.addEventListener("click", (event) => {
  const pixel = event.target.closest(".pixel");
  if (!pixel || !pixelGrid.contains(pixel)) {
    return;
  }

  const index = Number(pixel.dataset.index);
  pixelColors[index] = brushColor.value;
  pixel.style.backgroundColor = brushColor.value;
});

document.getElementById("clear-canvas").addEventListener("click", () => {
  for (let index = 0; index < pixelColors.length; index += 1) {
    pixelColors[index] = "#111827";
  }
  for (const pixel of pixelGrid.children) {
    pixel.style.backgroundColor = "";
  }
});

const connectionMessage = document.getElementById("connection-message");
if (!telegramApp) {
  connectionMessage.textContent =
    "Предпросмотр интерфейса. Откройте Mini App через Telegram для проверки";
}
