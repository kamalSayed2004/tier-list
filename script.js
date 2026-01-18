document.addEventListener("DOMContentLoaded", () => {
  // --- State & DOM References ---
  const tierListContainer = document.getElementById("tier-list-container");
  const bankContainer = document.getElementById("bank-container");
  const imageUpload = document.getElementById("image-upload");
  const uploadBtn = document.getElementById("upload-btn");
  const addTextBtn = document.getElementById("add-text-btn");
  const addTierBtn = document.getElementById("add-tier-btn");
  const resetBtn = document.getElementById("reset-btn");
  const saveBtn = document.getElementById("save-btn");
  const loadBtn = document.getElementById("import-file");

  // Options
  const settingsBtn = document.getElementById("settings-btn");
  const dropdownContent = document.querySelector(".dropdown-content");
  const exportImgBtn = document.getElementById("export-img-btn");

  const template = document.getElementById("tier-row-template");

  // Modal Refs
  const modalOverlay = document.getElementById("edit-modal");
  const modalCloseBtn = document.getElementById("modal-close");
  const modalSaveBtn = document.getElementById("modal-save-btn");
  const modalDeleteBtn = document.getElementById("modal-delete-btn");
  const modalTextInput = document.getElementById("card-text-input");
  const modalColorInput = document.getElementById("card-color-input");
  const modalColorValue = document.getElementById("color-value");
  const modalPreview = document.getElementById("card-preview");

  let currentEditCardId = null; // Track which card is being edited

  // Default Tiers Configuration
  const DEFAULT_TIERS = [
    { label: "S", color: "#ff7f7f" },
    { label: "A", color: "#ffbf7f" },
    { label: "B", color: "#ffdf7f" },
    { label: "C", color: "#ffff7f" },
    { label: "D", color: "#bfff7f" },
  ];

  let tiers = [];
  let cardIdCounter = 0;

  // --- Initialization ---
  init();

  function init() {
    loadState();
    setupDragAndDrop();
    setupEventListeners();
    setupModalListeners();
  }

  // --- Core Logic ---

  function createTier(label, color, existingId = null) {
    const id =
      existingId ||
      "tier_" + Date.now() + Math.random().toString(36).substr(2, 5);

    const clone = template.content.cloneNode(true);
    const row = clone.querySelector(".tier-row");
    const labelEl = clone.querySelector(".tier-label");
    const colorInput = clone.querySelector(".tier-color-input");
    const contentEl = clone.querySelector(".tier-content");
    const upBtn = clone.querySelector(".move-up");
    const downBtn = clone.querySelector(".move-down");
    const removeRowBtn = clone.querySelector(".remove-row");
    const clearBtn = clone.querySelector(".clear-row"); // The eraser
    const settingsBtn = clone.querySelector(".settings");

    row.dataset.id = id;
    labelEl.textContent = label;
    labelEl.style.backgroundColor = color;
    colorInput.value = rgbToHex(color);
    contentEl.id = `content-${id}`;

    // Event Listeners for Controls
    upBtn.addEventListener("click", () => moveTier(row, -1));
    downBtn.addEventListener("click", () => moveTier(row, 1));

    removeRowBtn.addEventListener("click", () => deleteTier(row));

    clearBtn.addEventListener("click", () => {
      if (confirm("Clear all cards in this tier?")) {
        Array.from(contentEl.children).forEach((c) =>
          bankContainer.appendChild(c),
        );
        saveState();
      }
    });

    // Color Picker Logic
    // Since input is overlaying the button, we listen to input change directly
    // and we can remove the explicit click trigger or keep it just in case

    colorInput.addEventListener("input", (e) => {
      labelEl.style.backgroundColor = e.target.value;
      saveState();
    });

    labelEl.addEventListener("blur", () => saveState());

    tierListContainer.appendChild(row);

    if (!existingId) {
      tiers.push({ id, label, color });
      saveState();
    }

    return row;
  }

  function addCardToBank(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      createCard({ type: "image", content: e.target.result }, bankContainer);
      saveState();
    };
    reader.readAsDataURL(file);
  }

  function createCard(data, parent, id = null) {
    const card = document.createElement("div");
    card.classList.add("tier-card");
    card.draggable = true;
    card.id = id || "card_" + Date.now() + "_" + cardIdCounter++;

    // Store data attributes
    card.dataset.type = data.type;

    // Apply Styles
    if (data.type === "image") {
      card.style.backgroundImage = `url(${data.content})`;
      card.dataset.content = data.content;
      card.textContent = "";
    } else {
      card.classList.add("text-card");
      card.textContent = data.content;
      card.dataset.content = data.content;
    }

    // Apply Custom Background Color if exists
    if (data.backgroundColor) {
      card.style.backgroundColor = data.backgroundColor;
      card.dataset.backgroundColor = data.backgroundColor;
    } else {
      // Default bg
      card.style.backgroundColor = data.type === "image" ? "#333" : "#4a4a55";
    }

    // Drag Events
    card.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("text/plain", card.id);
      e.dataTransfer.effectAllowed = "move";
      card.classList.add("dragging");
    });

    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      saveState();
    });

    // Double Click to Edit
    card.addEventListener("dblclick", (e) => {
      e.stopPropagation(); // prevent other dblclicks
      openEditModal(card);
    });

    parent.appendChild(card);
  }

  // --- Modal Logic ---

  function openEditModal(card) {
    currentEditCardId = card.id;
    modalOverlay.classList.remove("hidden");

    // Populate fields
    const type = card.dataset.type;
    const bgColor =
      card.dataset.backgroundColor ||
      (type === "image" ? "#333333" : "#4a4a55");
    const text = type === "text" ? card.dataset.content : "";

    modalTextInput.value = text;
    modalTextInput.disabled = type === "image";

    modalColorInput.value = rgbToHex(bgColor);
    modalColorValue.textContent = rgbToHex(bgColor);

    updatePreview(
      type,
      type === "image" ? card.dataset.content : text,
      bgColor,
    );
  }

  function updatePreview(type, content, color) {
    modalPreview.style.backgroundColor = color;
    modalPreview.className = "tier-card"; // reset
    if (type === "text") {
      modalPreview.classList.add("text-card");
      modalPreview.style.backgroundImage = "none";
      modalPreview.textContent = content;
    } else {
      modalPreview.style.backgroundImage = `url(${content})`;
      modalPreview.textContent = "";
    }
  }

  function setupModalListeners() {
    modalCloseBtn.addEventListener("click", closeModal);

    modalColorInput.addEventListener("input", (e) => {
      modalColorValue.textContent = e.target.value;
      // Update preview
      modalPreview.style.backgroundColor = e.target.value;
    });

    modalTextInput.addEventListener("input", (e) => {
      if (!modalTextInput.disabled) {
        modalPreview.textContent = e.target.value;
      }
    });

    modalSaveBtn.addEventListener("click", () => {
      if (!currentEditCardId) return;
      const card = document.getElementById(currentEditCardId);
      if (card) {
        const newColor = modalColorInput.value;
        card.style.backgroundColor = newColor;
        card.dataset.backgroundColor = newColor;

        if (card.dataset.type === "text") {
          const newText = modalTextInput.value;
          card.textContent = newText;
          card.dataset.content = newText;
        }
        saveState();
      }
      closeModal();
    });

    modalDeleteBtn.addEventListener("click", () => {
      if (!currentEditCardId) return;
      const card = document.getElementById(currentEditCardId);
      if (card && confirm("Are you sure you want to delete this card?")) {
        card.remove();
        saveState();
        closeModal();
      }
    });

    // Close on outside click
    modalOverlay.addEventListener("click", (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  }

  function closeModal() {
    modalOverlay.classList.add("hidden");
    currentEditCardId = null;
  }

  // --- Actions ---

  function moveTier(row, direction) {
    if (direction === -1 && row.previousElementSibling) {
      tierListContainer.insertBefore(row, row.previousElementSibling);
    } else if (direction === 1 && row.nextElementSibling) {
      tierListContainer.insertBefore(row.nextElementSibling, row);
    }
    saveState();
  }

  function deleteTier(row) {
    if (confirm("Delete this tier row? Cards will be moved to bank.")) {
      const content = row.querySelector(".tier-content");
      const cards = Array.from(content.children);
      cards.forEach((card) => bankContainer.appendChild(card));
      row.remove();
      saveState();
    }
  }

  // --- Drag and Drop ---
  function setupDragAndDrop() {
    document.addEventListener("dragover", (e) => {
      if (e.target.closest(".drop-zone")) {
        e.preventDefault();
        const zone = e.target.closest(".drop-zone");
        zone.classList.add("drag-over");
      }
    });

    document.addEventListener("dragleave", (e) => {
      if (e.target.closest(".drop-zone")) {
        const zone = e.target.closest(".drop-zone");
        zone.classList.remove("drag-over");
      }
    });

    document.addEventListener("drop", (e) => {
      const zone = e.target.closest(".drop-zone");
      if (zone) {
        e.preventDefault();
        zone.classList.remove("drag-over");

        const cardId = e.dataTransfer.getData("text/plain");
        const card = document.getElementById(cardId);

        if (card) {
          zone.appendChild(card);
          saveState();
        }
      }
    });
  }

  // --- Custom Color Picker Logic ---

  // --- Utils ---

  function setupEventListeners() {
    // Toggle Options Dropdown
    settingsBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dropdownContent.classList.toggle("show");
    });

    // Close dropdown when clicking outside
    window.addEventListener("click", (e) => {
      // Dropdown
      if (
        !settingsBtn.contains(e.target) &&
        !dropdownContent.contains(e.target)
      ) {
        dropdownContent.classList.remove("show");
      }
    });

    uploadBtn.addEventListener("click", () => imageUpload.click());
    imageUpload.addEventListener("change", (e) => {
      Array.from(e.target.files).forEach((file) => addCardToBank(file));
      imageUpload.value = "";
    });

    addTextBtn.addEventListener("click", () => {
      createCard({ type: "text", content: "New Card" }, bankContainer);
      saveState();
    });

    addTierBtn.addEventListener("click", () => {
      createTier("NEW", "#555555");
      saveState();
    });

    resetBtn.addEventListener("click", () => {
      if (confirm("Reset everything?")) {
        localStorage.clear();
        location.reload();
      }
    });

    saveBtn.addEventListener("click", () => {
      const data = serializeState();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tier-list-project.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    loadBtn.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = JSON.parse(ev.target.result);
          deserializeState(data);
        } catch (err) {
          alert("Invalid Save File");
        }
      };
      reader.readAsText(file);
      loadBtn.value = "";
    });

    // Export Image using html2canvas
    exportImgBtn.addEventListener("click", () => {
      const element = document.getElementById("capture-area");
      if (!element) return;

      html2canvas(element, {
        backgroundColor: "#111111",
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
      })
        .then((canvas) => {
          const link = document.createElement("a");
          link.download = "my-tier-list.png";
          link.href = canvas.toDataURL();
          link.click();
        })
        .catch((err) => {
          console.error(err);
          alert("Failed to generate image.");
        });
    });
  }

  // --- Persistence ---

  function serializeState() {
    const tierRows = Array.from(document.querySelectorAll(".tier-row"));
    const tiersData = tierRows.map((row) => {
      const labelEl = row.querySelector(".tier-label");
      const contentEl = row.querySelector(".tier-content");

      const cards = Array.from(contentEl.children).map((card) =>
        extractCardData(card),
      );

      return {
        id: row.dataset.id,
        label: labelEl.innerText,
        color: labelEl.style.backgroundColor,
        cards: cards,
      };
    });

    const bankCards = Array.from(bankContainer.children).map((card) =>
      extractCardData(card),
    );

    return { tiers: tiersData, bank: bankCards };
  }

  function extractCardData(card) {
    return {
      id: card.id,
      type: card.dataset.type || "image",
      content: card.dataset.content,
      backgroundColor: card.dataset.backgroundColor,
    };
  }

  function saveState() {
    const data = serializeState();
    localStorage.setItem("tierListState", JSON.stringify(data));
  }

  function loadState() {
    tierListContainer.innerHTML = "";
    bankContainer.innerHTML = "";

    const saved = localStorage.getItem("tierListState");
    if (saved) {
      try {
        const data = JSON.parse(saved);
        deserializeState(data);
      } catch (e) {
        console.error("Failed to load", e);
        loadDefaults();
      }
    } else {
      loadDefaults();
    }
  }

  function loadDefaults() {
    DEFAULT_TIERS.forEach((t) => createTier(t.label, t.color));
  }

  function deserializeState(data) {
    if (!data.tiers || !data.bank) return;

    tierListContainer.innerHTML = "";
    bankContainer.innerHTML = "";

    data.tiers.forEach((tierData) => {
      const row = createTier(tierData.label, tierData.color, tierData.id);
      const content = row.querySelector(".tier-content");
      tierData.cards.forEach((cardData) => {
        createCard(cardData, content, cardData.id);
      });
    });

    data.bank.forEach((cardData) => {
      createCard(cardData, bankContainer, cardData.id);
    });

    saveState();
  }

  function rgbToHex(col) {
    if (!col) return "#444444";
    if (col.charAt(0) == "#") return col;
    const rgb = col.match(/\d+/g);
    if (!rgb || rgb.length < 3) return "#444444";
    return (
      "#" +
      (
        (1 << 24) +
        (parseInt(rgb[0]) << 16) +
        (parseInt(rgb[1]) << 8) +
        parseInt(rgb[2])
      )
        .toString(16)
        .slice(1)
    );
  }
});
