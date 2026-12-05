const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");

const products = [
  {
    id: "p01",
    name: "The Everyday Cotton Tee",
    category: "Clothing",
    price: 1199,
    color: "Washed charcoal",
    badge: "Bestseller",
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85",
    stock: 12,
  },
  {
    id: "p02",
    name: "Market Day Tote",
    category: "Accessories",
    price: 1499,
    color: "Natural cotton",
    badge: "",
    image: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85",
    stock: 8,
  },
  {
    id: "p03",
    name: "Soft Knit Cardigan",
    category: "Clothing",
    price: 3299,
    color: "Oat milk",
    badge: "Just in",
    image: "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=900&q=85",
    stock: 6,
  },
  {
    id: "p04",
    name: "Daily Steel Bottle",
    category: "Home",
    price: 899,
    color: "Sage green",
    badge: "",
    image: "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=85",
    stock: 15,
  },
  {
    id: "p05",
    name: "Ribbed Beanie",
    category: "Accessories",
    price: 999,
    color: "Rust",
    badge: "",
    image: "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?auto=format&fit=crop&w=900&q=85",
    stock: 10,
  },
  {
    id: "p06",
    name: "Sunday Sweatshirt",
    category: "Clothing",
    price: 2799,
    color: "Heather grey",
    badge: "Bestseller",
    image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85",
    stock: 9,
  },
  {
    id: "p07",
    name: "Little Catchall Tray",
    category: "Home",
    price: 1299,
    color: "Hand-finished clay",
    badge: "",
    image: "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=85",
    stock: 7,
  },
  {
    id: "p08",
    name: "Everywhere Cap",
    category: "Accessories",
    price: 1099,
    color: "Deep olive",
    badge: "Just in",
    image: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?auto=format&fit=crop&w=900&q=85",
    stock: 11,
  },
];

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(data));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 16_384) {
        reject(new Error("Request body is too large."));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Request body must be valid JSON."));
      }
    });
    request.on("error", reject);
  });
}

async function createOrder(request, response) {
  let order;
  try {
    order = await readJson(request);
  } catch (error) {
    if (!response.destroyed) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (!order || typeof order !== "object" || Array.isArray(order)) {
    sendJson(response, 400, { error: "Order details are invalid." });
    return;
  }

  const name = typeof order.name === "string" ? order.name.trim() : "";
  const email = typeof order.email === "string" ? order.email.trim() : "";
  if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    sendJson(response, 400, { error: "Enter a valid name and email address." });
    return;
  }

  const address = typeof order.address === "string" ? order.address.trim() : "";
  const city = typeof order.city === "string" ? order.city.trim() : "";
  const state = typeof order.state === "string" ? order.state.trim() : "";
  const pincode = typeof order.pincode === "string" ? order.pincode.trim() : "";
  if (
    !address ||
    address.length > 200 ||
    !city ||
    city.length > 100 ||
    !state ||
    state.length > 100 ||
    !/^[1-9]\d{5}$/.test(pincode)
  ) {
    sendJson(response, 400, { error: "Enter a valid Indian delivery address and 6-digit PIN code." });
    return;
  }

  if (!Array.isArray(order.items) || order.items.length === 0 || order.items.length > products.length) {
    sendJson(response, 400, { error: "Your cart is empty or invalid." });
    return;
  }

  let subtotal = 0;
  const seenIds = new Set();
  for (const item of order.items) {
    const product = products.find((entry) => entry.id === item.id);
    if (
      !product ||
      seenIds.has(item.id) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > product.stock
    ) {
      sendJson(response, 400, { error: "One or more items in your cart are invalid." });
      return;
    }
    seenIds.add(item.id);
    subtotal += product.price * item.quantity;
  }

  const shipping = subtotal >= 2500 ? 0 : 99;
  sendJson(response, 201, {
    orderId: `MR-${randomUUID().slice(0, 8).toUpperCase()}`,
    total: subtotal + shipping,
  });
}

function serveStatic(request, response, pathname) {
  let relativePath;
  try {
    relativePath = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  } catch {
    sendJson(response, 400, { error: "Invalid URL path." });
    return;
  }
  const filePath = path.resolve(PUBLIC_DIR, relativePath);
  if (!filePath.startsWith(`${PUBLIC_DIR}${path.sep}`)) {
    sendJson(response, 403, { error: "Forbidden." });
    return;
  }

  fs.readFile(filePath, (error, contents) => {
    if (error) {
      sendJson(response, 404, { error: "Not found." });
      return;
    }
    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath)] || "application/octet-stream",
    });
    response.end(contents);
  });
}

const requestCounts = {};

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/metrics" && request.method === "GET") {
    let body = "# TYPE morrow_http_requests_total counter\n";
    for (const [status, count] of Object.entries(requestCounts)) {
      body += `morrow_http_requests_total{status="${status}"} ${count}\n`;
    }
    response.writeHead(200, { "Content-Type": "text/plain; version=0.0.4" });
    response.end(body);
    return;
  }
  if (url.pathname !== "/health") {
    response.on("finish", () => {
      requestCounts[response.statusCode] = (requestCounts[response.statusCode] || 0) + 1;
    });
  }
  if (url.pathname === "/health" && request.method === "GET") {
    sendJson(response, 200, { status: "ok" });
    return;
  }
  if (url.pathname === "/api/products" && request.method === "GET") {
    sendJson(response, 200, products);
    return;
  }
  if (url.pathname === "/api/orders" && request.method === "POST") {
    await createOrder(request, response);
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    sendJson(response, 404, { error: "API route not found." });
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }
  serveStatic(request, response, url.pathname);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Morrow Store is running at http://localhost:${PORT}`);
});

process.on("SIGTERM", () => {
  server.close(() => process.exit(0));
});
