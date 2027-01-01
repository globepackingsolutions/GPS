export function getPrimaryImageId(product) {
  if (!product) return "";
  if (typeof product.primaryImageId === "string" && product.primaryImageId) {
    return product.primaryImageId;
  }
  const code = (product.code || product.id || "").toString().trim().toLowerCase();
  return code ? `${code}:primary` : "";
}

export function isValidImageId(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 160) return false;
  return /^[a-z0-9][a-z0-9._:-]*$/i.test(trimmed);
}
