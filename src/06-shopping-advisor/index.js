import { z } from "zod";
import { chatInput, citeSearch, loggedTool, makeAgent, searchEvidence, webTool } from "../agent.js";

export const path = "/shopping/chat";
export const input = chatInput;
const catalogue = [
  { id: 1, name: "Lenovo IdeaPad", category: "laptop", price: 45000, stock: 8, ram: "8GB" },
  { id: 2, name: "ASUS Vivobook", category: "laptop", price: 55000, stock: 5, ram: "16GB" },
  { id: 3, name: "MacBook Air", category: "laptop", price: 90000, stock: 3, ram: "16GB" },
  { id: 4, name: "Dell Inspiron", category: "laptop", price: 60000, stock: 0, ram: "16GB" },
  { id: 5, name: "Logitech Mouse", category: "accessories", price: 1500, stock: 20 },
  { id: 6, name: "Mechanical Keyboard", category: "accessories", price: 3500, stock: 12 },
];
const nameKey = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
const find = (name) => catalogue.find((product) => nameKey(product.name) === nameKey(name));
const productInput = z.object({ productName: z.string().trim().min(1).describe("Full catalogue product name") });
const budget = z.number().nonnegative();

export function filterProducts({ category, maxPrice, minRamGB }) {
  const normalized = category.toLowerCase();
  const group = ({ laptops: "laptop", accessory: "accessories" })[normalized] ?? normalized;
  return catalogue.filter((product) =>
    product.category === group &&
    (maxPrice === undefined || product.price <= maxPrice) &&
    (minRamGB === undefined || (product.ram && Number.parseInt(product.ram, 10) >= minRamGB)));
}

export function makeHandler(model, search, log) {
  const tools = [
    loggedTool("search_product", "Find official store price, stock and specifications by product name.", productInput,
      ({ productName }) => find(productName) ?? { found: false }, log),
    loggedTool("filter_products", "Filter store products by category, inclusive max price in INR, and minimum RAM in GB. Includes out-of-stock items.",
      z.object({ category: z.string().trim().min(1), maxPrice: budget.optional(), minRamGB: z.number().positive().optional() }),
      filterProducts, log),
    loggedTool("check_stock", "Check store availability for one product.", productInput,
      ({ productName }) => {
        const product = find(productName);
        return product ? { name: product.name, stock: product.stock, available: product.stock > 0 } : { found: false };
      }, log),
    loggedTool("quote_bundle", "Calculate an exact store bundle total in INR and check its stock and budget.",
      z.object({
        items: z.array(productInput.extend({ quantity: z.number().int().min(1).max(100) })).min(1).max(20),
        maxPrice: budget,
      }),
      ({ items, maxPrice }) => {
        const quantities = new Map();
        for (const { productName, quantity } of items) {
          const product = find(productName);
          if (!product) return { found: false, productName };
          quantities.set(product, (quantities.get(product) ?? 0) + quantity);
        }
        const lines = [...quantities].map(([product, quantity]) => ({
          name: product.name, quantity, stock: product.stock, subtotal: quantity * product.price,
        }));
        const total = lines.reduce((sum, line) => sum + line.subtotal, 0);
        return { total, withinBudget: total <= maxPrice, inStock: lines.every((line) => line.stock >= line.quantity), lines };
      }, log),
  ];
  if (search) tools.push(webTool(search, log));
  const run = makeAgent(model, tools, [
    "You advise customers using the fictional store catalogue. Use tools for every store price, stock and product specification claim.",
    "Store prices are INR. Never recommend out-of-stock items as purchasable. Use quote_bundle for proposed bundles.",
    "Use Tavily only for explicit online comparisons or external market research, and fetch internal facts separately.",
    "Separate store prices from web results. If SKU, region or configuration is uncertain, say that external offers may not be like-for-like.",
    "If external search is unavailable or returns no useful evidence, say so and avoid external price claims. The server appends retrieved source URLs.",
    "Answer general educational questions directly.",
  ].join("\n"));
  return async ({ prompt }) => {
    const { answer, messages } = await run(prompt);
    const { searched, urls } = searchEvidence(messages);
    if (searched && !urls.length) {
      return "External search returned no usable results, so I could not verify an online comparison.";
    }
    return citeSearch(answer, urls);
  };
}
