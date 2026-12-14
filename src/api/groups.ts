import { graphqlRequest } from './graphql'
import { formatPayloadErrors } from './services'
import type {
  CreateServiceGroupInput,
  DeletePayload,
  ServiceGroup,
  ServiceGroupPayload,
  UpdateServiceGroupInput,
} from '../types/services'

const SERVICE_GROUP_FIELDS = `
  id
  name
  description
  created_at
  updated_at
`

const LIST_SERVICE_GROUPS_QUERY = `
  query ServiceGroups {
    service_groups {
      ${SERVICE_GROUP_FIELDS}
    }
  }
`

const GET_SERVICE_GROUP_QUERY = `
  query ServiceGroup($id: ID!) {
    service_group(id: $id) {
      ${SERVICE_GROUP_FIELDS}
    }
  }
`

const CREATE_SERVICE_GROUP_MUTATION = `
  mutation CreateServiceGroup($input: CreateServiceGroupInput!) {
    create_service_group(input: $input) {
      group { ${SERVICE_GROUP_FIELDS} }
      errors { message code field }
    }
  }
`

const UPDATE_SERVICE_GROUP_MUTATION = `
  mutation UpdateServiceGroup($input: UpdateServiceGroupInput!) {
    update_service_group(input: $input) {
      group { ${SERVICE_GROUP_FIELDS} }
      errors { message code field }
    }
  }
`

const DELETE_SERVICE_GROUP_MUTATION = `
  mutation DeleteServiceGroup($id: ID!) {
    delete_service_group(id: $id) {
      success
      errors { message code field }
    }
  }
`

export async function fetchServiceGroups(): Promise<ServiceGroup[]> {
  const data = await graphqlRequest<{ service_groups: ServiceGroup[] }>(LIST_SERVICE_GROUPS_QUERY)
  return data.service_groups
}

export async function fetchServiceGroup(id: string): Promise<ServiceGroup | null> {
  const data = await graphqlRequest<{ service_group: ServiceGroup | null }>(GET_SERVICE_GROUP_QUERY, {
    id,
  })
  return data.service_group
}

export async function createServiceGroup(
  input: CreateServiceGroupInput,
): Promise<ServiceGroupPayload> {
  const data = await graphqlRequest<{ create_service_group: ServiceGroupPayload }>(
    CREATE_SERVICE_GROUP_MUTATION,
    { input },
  )
  return data.create_service_group
}

export async function updateServiceGroup(
  input: UpdateServiceGroupInput,
): Promise<ServiceGroupPayload> {
  const data = await graphqlRequest<{ update_service_group: ServiceGroupPayload }>(
    UPDATE_SERVICE_GROUP_MUTATION,
    { input },
  )
  return data.update_service_group
}

export async function deleteServiceGroup(id: string): Promise<DeletePayload> {
  const data = await graphqlRequest<{ delete_service_group: DeletePayload }>(
    DELETE_SERVICE_GROUP_MUTATION,
    { id },
  )
  return data.delete_service_group
}

export { formatPayloadErrors }
