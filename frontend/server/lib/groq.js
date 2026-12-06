import OpenAI from 'openai'

// Cliente único de Groq (API compatible con OpenAI).
export const client = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
})
