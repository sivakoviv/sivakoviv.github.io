"use strict";

const API_BASE = "https://ledmatrix-api.matrix-control.workers.dev";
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
} else {
  const inviteCode = new URLSearchParams(window.location.search).get("invite");
  if (inviteCode) {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("invite");
    window.history.replaceState(null, "", cleanUrl);
  }

  let accessToken = null;
  let currentUser = null;
  const inviteResult = document.getElementById("invite-result");
  const inviteFeedback = document.getElementById("invite-feedback");
  const inviteUrlField = document.getElementById("invite-url");
  const inviteButton = document.getElementById("invite-user");
  const copyInviteButton = document.getElementById("copy-invite");
  const usersList = document.getElementById("users-list");
  const invitesList = document.getElementById("invites-list");
  const deviceStatus = document.getElementById("device-status");
  const modeButtons = Array.from(document.querySelectorAll("[data-mode]"));
  let selectedDeviceId = null;

  function setConnectionMessage(message, state) {
    connectionMessage.textContent = message;
    document.getElementById("connection-status").dataset.state = state;
  }

  function errorMessage(code) {
    const messages = {
      invite_required: "У вас пока нет доступа. Попросите администратора прислать приглашение.",
      invite_invalid_or_expired: "Приглашение недействительно или уже использовано.",
      telegram_bot_token_not_configured: "В Cloudflare Worker ещё не добавлен секрет токена бота.",
      owner_id_not_configured: "В Cloudflare Worker ещё не настроен Telegram ID владельца.",
      database_not_configured: "Cloudflare Worker не видит привязанную D1 базу.",
      origin_not_allowed: "Запрос отклонён: адрес Mini App не разрешён в backend.",
      telegram_data_expired: "Данные Telegram устарели. Закройте и снова откройте Mini App.",
      session_invalid_or_expired: "Сессия истекла. Закройте и снова откройте Mini App.",
      mqtt_not_configured: "Секреты backend MQTT ещё не настроены.",
      mqtt_connect_timeout: "EMQX не ответил вовремя.",
      mqtt_connection_rejected: "EMQX отклонил MQTT-подключение backend.",
      mqtt_bad_credentials:
        "EMQX отклонил имя или пароль backend-учётки MQTT.",
      invalid_mode: "Этот режим не поддерживается устройством.",
      device_not_found: "Устройство не найдено в реестре.",
      internal_error: "В backend произошла ошибка. Попробуйте позже."
    };
    if (code && code.startsWith("mqtt_connection_rejected_code_")) {
      return "EMQX отклонил MQTT-подключение backend.";
    }
    return messages[code] || "Не удалось связаться с backend. Проверьте настройки Worker.";
  }

  async function apiRequest(path, options) {
    const requestOptions = options || {};
    const headers = new Headers();
    if (requestOptions.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (accessToken && requestOptions.authenticated !== false) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    const response = await fetch(`${API_BASE}${path}`, {
      method: requestOptions.method || "GET",
      headers,
      body: requestOptions.body === undefined
        ? undefined
        : JSON.stringify(requestOptions.body),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer"
    });

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error("Backend вернул некорректный ответ.");
    }
    if (!response.ok) {
      const error = new Error(errorMessage(payload.error));
      error.code = payload.error;
      throw error;
    }
    return payload;
  }

  function addManagementRow(container, label, actionText, onAction, disabled) {
    const row = document.createElement("div");
    row.className = "management-row";
    const text = document.createElement("span");
    text.textContent = label;
    row.append(text);

    if (actionText) {
      const button = document.createElement("button");
      button.className = "secondary-button";
      button.type = "button";
      button.textContent = actionText;
      button.disabled = Boolean(disabled);
      button.addEventListener("click", onAction);
      row.append(button);
    }
    container.append(row);
  }

  async function refreshDevices() {
    const data = await apiRequest("/api/devices");
    const device = data.devices.find((item) => item.id === "matrix-001") ||
      data.devices[0];
    selectedDeviceId = device ? device.id : null;

    for (const button of modeButtons) {
      button.disabled = !selectedDeviceId;
    }

    if (!device) {
      deviceStatus.textContent =
        "Устройство не найдено в реестре. Добавьте его в D1.";
      return;
    }

    const lastMode = device.last_mode;
    if (lastMode) {
      for (const button of modeButtons) {
        button.textContent =
          button.dataset.mode === lastMode ? "Выбрано" : "Выбрать";
      }
    }
    deviceStatus.textContent = `${device.name} · ${device.last_seen_at ? "на связи" : "ожидание подключения"}`;
  }

  async function sendMode(mode, button) {
    if (!selectedDeviceId || button.disabled) {
      return;
    }
    const previousText = button.textContent;
    button.disabled = true;
    button.textContent = "Отправка…";
    setConnectionMessage("Отправка команды MQTT…", "pending");
    try {
      const result = await apiRequest(
        `/api/devices/${encodeURIComponent(selectedDeviceId)}/command`,
        { method: "POST", body: { mode } }
      );
      for (const modeButton of modeButtons) {
        modeButton.textContent =
          modeButton.dataset.mode === result.mode ? "Выбрано" : "Выбрать";
      }
      setConnectionMessage(
        `Команда ${result.mode} отправлена устройству ${result.deviceId}`,
        "connected"
      );
    } catch (error) {
      setConnectionMessage(error.message, "error");
      button.textContent = previousText;
    } finally {
      for (const modeButton of modeButtons) {
        modeButton.disabled = !selectedDeviceId;
      }
    }
  }

  for (const button of modeButtons) {
    button.addEventListener("click", () => {
      sendMode(button.dataset.mode, button);
    });
  }

  function confirmAction(message) {
    if (typeof telegramApp.showConfirm === "function") {
      return new Promise((resolve) => telegramApp.showConfirm(message, resolve));
    }
    return Promise.resolve(window.confirm(message));
  }

  async function refreshManagementLists() {
    const [usersData, invitesData] = await Promise.all([
      apiRequest("/api/users"),
      apiRequest("/api/invites")
    ]);

    usersList.replaceChildren();
    if (usersData.users.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted-copy";
      empty.textContent = "Пользователей пока нет.";
      usersList.append(empty);
    }
    for (const user of usersData.users) {
      const isOwner = user.role === "owner";
      const isCurrentUser = currentUser && user.telegram_id === currentUser.id;
      const label = `${isOwner ? "Владелец" : "Администратор"} · Telegram ID ${user.telegram_id}`;
      addManagementRow(
        usersList,
        label,
        isOwner ? "" : "Отозвать",
        async () => {
          if (!await confirmAction(`Отозвать доступ у Telegram ID ${user.telegram_id}?`)) {
            return;
          }
          try {
            await apiRequest(`/api/users/${user.telegram_id}`, { method: "DELETE" });
            await refreshManagementLists();
          } catch (error) {
            setConnectionMessage(error.message, "error");
          }
        },
        isCurrentUser
      );
    }

    invitesList.replaceChildren();
    if (invitesData.invites.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted-copy";
      empty.textContent = "Пока нет активных приглашений.";
      invitesList.append(empty);
    }
    for (const invite of invitesData.invites) {
      const expiresAt = new Date(invite.expires_at * 1000).toLocaleString();
      addManagementRow(
        invitesList,
        `Истекает ${expiresAt}`,
        "Отозвать",
        async () => {
          try {
            await apiRequest(`/api/invites/${invite.id}`, { method: "DELETE" });
            await refreshManagementLists();
          } catch (error) {
            setConnectionMessage(error.message, "error");
          }
        }
      );
    }
  }

  async function initializeAccess() {
    if (!telegramApp.initData) {
      setConnectionMessage("Telegram не передал данные авторизации.", "error");
      return;
    }

    setConnectionMessage("Проверка Telegram и подключение к backend…", "pending");
    try {
      let session;
      try {
        session = await apiRequest("/api/session", {
          method: "POST",
          authenticated: false,
          body: { initData: telegramApp.initData }
        });
      } catch (error) {
        if (error.code !== "invite_required" || !inviteCode) {
          throw error;
        }
        session = await apiRequest("/api/invites/redeem", {
          method: "POST",
          authenticated: false,
          body: { initData: telegramApp.initData, code: inviteCode }
        });
      }

      accessToken = session.token;
      const profile = await apiRequest("/api/me");
      currentUser = profile.user;
      inviteButton.disabled = false;
      setConnectionMessage(
        `Доступ подтверждён · ${currentUser.role === "owner" ? "владелец" : "администратор"}`,
        "connected"
      );
      await refreshManagementLists();
      await refreshDevices();
    } catch (error) {
      if (error.code === "owner_id_not_configured" && telegramApp.initData) {
        try {
          const identity = await apiRequest("/api/telegram-id", {
            method: "POST",
            authenticated: false,
            body: { initData: telegramApp.initData }
          });
          setConnectionMessage(
            `Добавьте ваш Telegram ID ${identity.telegramId} в переменную OWNER_TELEGRAM_ID Worker.`,
            "error"
          );
          return;
        } catch (identityError) {
          setConnectionMessage(identityError.message, "error");
          return;
        }
      }
      setConnectionMessage(error.message, "error");
    }
  }

  inviteButton.addEventListener("click", async () => {
    inviteButton.disabled = true;
    try {
      const result = await apiRequest("/api/invites", {
        method: "POST",
        body: {}
      });
      inviteUrlField.value = result.inviteUrl;
      inviteFeedback.textContent = "Ссылка действует 15 минут и может быть использована один раз.";
      inviteResult.hidden = false;
      await refreshManagementLists();
    } catch (error) {
      setConnectionMessage(error.message, "error");
    } finally {
      inviteButton.disabled = false;
    }
  });

  copyInviteButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(inviteUrlField.value);
      inviteFeedback.textContent = "Ссылка скопирована. Передавайте её только нужному пользователю.";
    } catch {
      inviteFeedback.textContent = "Автокопирование недоступно. Выделите ссылку и скопируйте вручную.";
      inviteUrlField.focus();
      inviteUrlField.select();
    }
  });

  initializeAccess();
}
