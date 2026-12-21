// Тести «Картотеки». Запуск: відкрийте tests.html (через GitHub Pages або локальний сервер).
// Кожен тест отримує свіжий екран із застосунком (page). Корисне:
//   page.$(sel), page.$$(sel), page.text(sel), page.click(sel), page.realClick(sel),
//   page.type(sel, value), page.check(sel, true/false), page.submit(sel),
//   await page.waitFor(sel | fn, ms), await page.waitReady(), await page.reload(),
//   page.mock(urlPattern, { status, body, delay, error }), page.requests, page.storage
// Перевірки: expect(x).toBe / toEqual / toBeTruthy / toExist / toContain / toHaveLength /
//   toHaveClass / toMatch / toBeDisabled / toBeVisible / toBeGreaterThan, і .not перед будь-якою.

describe("Завантаження", () => {
  it("на старті показує 20 карток", async (page) => {
    await page.waitReady();
    expect(page.$$(".card")).toHaveLength(20);
  });

  it("у кожної картки є картинка з alt, ім'я і data-id", async (page) => {
    await page.waitReady();
    const card = page.$(".card");
    expect(card).toExist();
    expect(card.dataset.id).toBeTruthy();
    expect(card.querySelector(".name")).toExist();
    expect(card.querySelector("img").alt).toBe(page.text(card.querySelector(".name")));
  });
});

describe("Пошук", () => {
  it("«rick» показує лише Ріків", async (page) => {
    await page.waitReady();
    page.type("#search", "rick");
    page.submit("#search-form");
    await page.waitFor(() => page.$$(".card").length && page.$$(".card .name").every((n) => /rick/i.test(n.textContent)));
    expect(page.$$(".card").length).toBeGreaterThan(0);
  });

  it("неіснуюче ім'я → «Нічого не знайдено», без помилки", async (page) => {
    await page.waitReady();
    page.type("#search", "zzzz");
    page.submit("#search-form");
    await page.waitFor(".empty");
    expect(page.text(".empty")).toBe("Нічого не знайдено");
    expect(page.$(".error")).not.toExist();
  });
});

describe("Пагінація", () => {
  it("«Назад» вимкнена на першій сторінці", async (page) => {
    await page.waitReady();
    expect(page.$("#prev")).toBeDisabled();
    expect(page.$("#next")).not.toBeDisabled();
  });
});

describe("Обрані", () => {
  it("★ додає і прибирає з обраних", async (page) => {
    await page.waitReady();
    const card = page.$(".card");
    page.click(card.querySelector(".fav"));
    expect(page.$(".card")).toHaveClass("favorite");
    page.click(page.$(".card .fav"));
    expect(page.$(".card")).not.toHaveClass("favorite");
  });

  it("обрані переживають перезавантаження", async (page) => {
    await page.waitReady();
    page.click(page.$(".card .fav"));
    await page.reload();
    expect(page.$(".card")).toHaveClass("favorite");
  });
});

describe("Нотатки", () => {
  it("порожня нотатка → «Введіть нотатку»", async (page) => {
    await page.waitReady();
    page.click(page.$(".card"));
    page.type("#note-form [name=note]", "");
    page.submit("#note-form");
    expect(page.text(".error")).toBe("Введіть нотатку");
  });
});

describe("Помилка мережі", () => {
  it("без мережі показує помилку, а не вічне завантаження", async (page) => {
    await page.waitReady();
    page.mock("/api/character", { error: true });      // будь-який наступний запит «падає»
    page.type("#search", "rick");
    page.submit("#search-form");
    await page.waitFor(".error");
    expect(page.$(".loading")).not.toExist();
  });
});

describe("Старт", () => {
  it("до першої відповіді видно «Завантаження…», а не «Нічого не знайдено»", async (page) => {
    expect(page.$(".loading")).toExist();
    expect(page.$(".empty")).not.toExist();
  });
});

describe("Індикатор", () => {
  it("поки йде пошук, видно «Завантаження…»", async (page) => {
    await page.waitReady();
    page.mock("/api/character", { delay: 1000, body: { info: { next: null, prev: null, pages: 1 }, results: [] } });
    page.type("#search", "rick");
    page.submit("#search-form");
    await page.wait(150);
    expect(page.$(".loading")).toExist();
  });
});

describe("Запити", () => {
  it("один пошук — рівно один запит", async (page) => {
    await page.waitReady();
    page.click(page.$(".card"));
    page.click(page.$(".card"));
    const before = page.requests.length;
    page.type("#search", "rick");
    page.submit("#search-form");
    await page.wait(500);
    expect(page.requests.length - before).toBe(1);
  });
});

describe("Пейджер", () => {
  it("«Далі» шле рівно один запит і не сидить у формі пошуку", async (page) => {
    await page.waitReady();
    expect(page.$("#search-form #next")).not.toExist();
    const before = page.requests.length;
    page.click("#next");
    await page.wait(500);
    expect(page.requests.length - before).toBe(1);
  });
});

describe("Пагінація: порядок", () => {
  it("перший запит після «Далі» — за сторінкою 2", async (page) => {
    await page.waitReady();
    const before = page.requests.length;
    page.click("#next");
    expect(page.requests[before]?.url).toMatch(/[?&]page=2(&|$)/);
  });
});

describe("Гонка", () => {
  it("повільна перша відповідь не перекриває швидку другу", async (page) => {
    await page.waitReady();
    page.mock(/name=rick/, { delay: 800, body: { info: { next: null, prev: null, pages: 1 }, results: [{ id: 1, name: "Rick", status: "Alive", species: "Human", image: "" }] } });
    page.mock(/name=morty/, { delay: 50, body: { info: { next: null, prev: null, pages: 1 }, results: [{ id: 2, name: "Morty", status: "Alive", species: "Human", image: "" }] } });
    page.type("#search", "rick"); page.submit("#search-form");
    page.type("#search", "morty"); page.submit("#search-form");
    await page.wait(1200);
    expect(page.text(".card .name")).toBe("Morty");
  });
});

describe("Номер сторінки", () => {
  it("на старті «сторінка 1 з 42»", async (page) => {
    await page.waitReady();
    expect(page.text("#page-info")).toBe("сторінка 1 з 42");
  });
});

describe("Пошук і сторінки", () => {
  it("пошук після «Далі» починається з першої сторінки", async (page) => {
    await page.waitReady();
    page.click("#next");
    await page.wait(800);
    const before = page.requests.length;
    page.type("#search", "rick");
    page.submit("#search-form");
    expect(page.requests[before]?.url).toMatch(/[?&]page=1(&|$)/);
  });
});

describe("Фільтр статусу", () => {
  it("«Мертві» питає API і показує 20 лише мертвих", async (page) => {
    await page.waitReady();
    page.select("#status-filter", "dead");
    await page.waitFor(() => page.requests.some((r) => r.url.includes("status=dead") && r.status === 200));
    await page.waitFor(() => page.$$(".card").length === 20);
    expect(page.$$(".card .meta").every((m) => m.textContent.startsWith("Dead"))).toBe(true);
  });
});

describe("Випадковий", () => {
  it("показує одного персонажа без помилки", async (page) => {
    await page.waitReady();
    page.click("#random");
    await page.waitFor(() => page.$$(".card").length === 1 || page.$(".error"));
    expect(page.$(".error")).not.toExist();
    expect(page.$$(".card")).toHaveLength(1);
  });
});

describe("Картинки", () => {
  it("картинки не сплющені до нульової висоти", async (page) => {
    await page.waitReady();
    expect(page.win.getComputedStyle(page.$(".card img")).maxHeight).not.toBe("0px");
  });
});

describe("Безпека", () => {
  it("ім'я з HTML показується як текст", async (page) => {
    await page.waitReady();
    page.mock(/name=xss/, { body: { info: { next: null, prev: null, pages: 1 }, results: [{ id: 1, name: "<b>Rick</b>", status: "Alive", species: "Human", image: "" }] } });
    page.type("#search", "xss");
    page.submit("#search-form");
    await page.waitFor(() => page.$$(".card").length === 1);
    expect(page.$(".card .name b")).not.toExist();
    expect(page.text(".card .name")).toBe("<b>Rick</b>");
  });
});

describe("Перекриття", () => {
  it("кнопку ★ не перекриває невидимий шар", async (page) => {
    await page.waitReady();
    const btn = page.$(".card .fav");
    btn.scrollIntoView({ block: "center" });
    expect(page.realClick(btn)).toBe(btn);
  });
});

describe("Вибір картки", () => {
  it("клік по картинці чи імені виділяє картку", async (page) => {
    await page.waitReady();
    page.click(".card img");
    expect(page.$(".card")).toHaveClass("selected");
    page.click(page.$$(".card")[1].querySelector(".name"));
    expect(page.$$(".card")[1]).toHaveClass("selected");
  });
});

describe("Обрані: підсвітка", () => {
  it("★ додає картці клас favorite", async (page) => {
    await page.waitReady();
    page.click(".card .fav");
    expect(page.$(".card")).toHaveClass("favorite");
  });
});

describe("Обрані: прибрати", () => {
  it("другий клік ★ повертає «☆ в обрані»", async (page) => {
    await page.waitReady();
    page.click(".card .fav");
    page.click(".card .fav");
    expect(page.text(".card .fav")).toBe("☆ в обрані");
  });
});

describe("Обрані: лічильник", () => {
  it("після ★ показує «обраних: 1»", async (page) => {
    await page.waitReady();
    page.click(".card .fav");
    expect(page.text("#fav-count")).toBe("обраних: 1");
  });
});

describe("Обрані: збереження", () => {
  it("зберігаються в localStorage під ключем favorites", async (page) => {
    await page.waitReady();
    const id = Number(page.$(".card").dataset.id);
    page.click(".card .fav");
    expect(JSON.parse(page.storage.get("favorites") || "[]")).toEqual([id]);
  });
});

describe("Лише обрані", () => {
  it("показує тільки обрану картку", async (page) => {
    await page.waitReady();
    page.click(".card .fav");
    page.check("#only-favorites", true);
    expect(page.$$(".card")).toHaveLength(1);
  });
});

describe("Лише обрані: вимкнути", () => {
  it("після вимкнення знову 20 карток", async (page) => {
    await page.waitReady();
    page.click(".card .fav");
    page.check("#only-favorites", true);
    page.check("#only-favorites", false);
    expect(page.$$(".card")).toHaveLength(20);
  });
});

describe("Доступність", () => {
  it("чекбокс «лише обрані» має підпис", async (page) => {
    await page.waitReady();
    expect(page.$("#only-favorites").labels.length).toBe(1);
  });
});

describe("Нотатки: кому", () => {
  it("нотатка зберігається для вибраної картки", async (page) => {
    await page.waitReady();
    const third = page.$$(".card")[2];
    const id = third.dataset.id;
    page.click(third);
    page.type("#note-form [name=note]", "тест");
    page.submit("#note-form");
    expect(page.text(`.card[data-id="${id}"] .note`)).toBe("тест");
  });
});

describe("Нотатки: збереження", () => {
  it("зберігаються в localStorage під ключем notes", async (page) => {
    await page.waitReady();
    const card = page.$(".card");
    const id = card.dataset.id;
    page.click(card);
    page.type("#note-form [name=note]", "привіт");
    page.submit("#note-form");
    expect(JSON.parse(page.storage.get("notes") || "{}")[id]).toBe("привіт");
  });
});
