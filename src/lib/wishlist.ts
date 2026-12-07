const AMAZON_HOST = /(^|\.)(amazon\.[a-z.]+|amzn\.to)$/i

export function isAmazonUrl(url: string): boolean {
  try {
    return AMAZON_HOST.test(new URL(url).hostname)
  } catch {
    return false
  }
}

export function amazonSearchUrl(query: string): string {
  return `https://www.amazon.com.br/s?k=${encodeURIComponent(query.trim())}`
}
