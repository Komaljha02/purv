
function normalizeText(value = "") {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a, b) {
  const matrix = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[a.length][b.length];
}

function getProductText(product) {
  return normalizeText([
    product.name,
    product.category,
    product.category_slug,
    product.categorySlug,
    product.description,
  ].filter(Boolean).join(" "));
}

function getTokenMatchScore(queryToken, productTokens) {
  let bestScore = 0;

  for (const word of productTokens) {
    if (word.includes(queryToken)) {
      bestScore = Math.max(bestScore, 100 - Math.abs(word.length - queryToken.length));
      continue;
    }

    // Very short searches should match actual letters, not fuzzy guesses.
    if (queryToken.length <= 2) continue;

    const distance = levenshtein(queryToken, word);
    const allowedDistance =
      queryToken.length >= 7 ? 2 : 1;

    if (distance <= allowedDistance) {
      const score = 75 - distance * 10;
      bestScore = Math.max(bestScore, score);
    }
  }

  return bestScore;
}

export function getProductSearchScore(product, query) {
  const normalizedQuery = normalizeText(query);

  if (!normalizedQuery) return 1;

  const name = normalizeText(product.name);
  const searchableText = getProductText(product);
  const queryTokens = normalizedQuery.split(" ").filter(Boolean);
  const productTokens = searchableText.split(" ").filter(Boolean);

  if (name === normalizedQuery) return 1000;
  if (name.includes(normalizedQuery)) return 900;
  if (searchableText.includes(normalizedQuery)) return 800;

  let totalScore = 0;

  for (const token of queryTokens) {
    const score = getTokenMatchScore(token, productTokens);

    if (!score) return 0;

    totalScore += score;
  }

  return totalScore;
}

export function getProductMatches(products, query, limit = 6) {
  if (!query.trim()) return [];

  return products
    .map((product) => ({
      product,
      score: getProductSearchScore(product, query),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.product);
}
