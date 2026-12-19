import { apiHeaders } from './http'

const GRAPHQL_URL = '/api/graphql'

interface GraphQLResponse<T> {
  data?: T
  errors?: { message: string }[]
}

export async function graphqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: await apiHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ query, variables }),
  })

  if (!res.ok) {
    throw new Error(`GraphQL request failed: HTTP ${res.status}`)
  }

  const body = (await res.json()) as GraphQLResponse<T>

  if (body.errors?.length) {
    throw new Error(body.errors.map((e) => e.message).join('; '))
  }

  if (!body.data) {
    throw new Error('GraphQL response missing data')
  }

  return body.data
}
