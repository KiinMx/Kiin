import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  decodeWorkspace,
  isShortWorkspaceCode,
  normalizeWorkspaceConfig,
  type WorkspaceConfig,
} from "./urlState";

const CREATE_RPC = "create_shared_workspace";
const READ_RPC = "get_shared_workspace";

export async function createSharedWorkspaceCode(
  config: WorkspaceConfig
): Promise<string> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc(CREATE_RPC, { payload: config });

  if (error) throw new Error(error.message);
  if (typeof data !== "string" || !isShortWorkspaceCode(data)) {
    throw new Error("Supabase devolvió un identificador de enlace inválido.");
  }

  return data;
}

export async function fetchSharedWorkspace(
  code: string
): Promise<WorkspaceConfig | null> {
  if (!isShortWorkspaceCode(code)) return null;

  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.rpc(READ_RPC, { share_id: code });
  if (error) throw new Error(error.message);

  return normalizeWorkspaceConfig(data);
}

/**
 * Accepts both the new 7-character code and legacy base64 payloads so links
 * created before this feature keep working.
 */
export async function resolveWorkspaceFromCode(
  value: string
): Promise<WorkspaceConfig | null> {
  const legacy = decodeWorkspace(value);
  if (legacy) return legacy;

  if (!isShortWorkspaceCode(value)) return null;
  return fetchSharedWorkspace(value);
}
