import { useAuth } from "@/components/AuthProvider";
import { allAccounts } from "./demoAuth";
import { readCampaignRecord, useCampaignRecord } from "./campaignStore";

// Which patient's campaign the logged-in user runs (null if none)
export function useMyPatientId() {
  const { user } = useAuth();
  const [record] = useCampaignRecord(user?.id);
  return record?.campaign?.patientId ?? null;
}

// The account that runs a patient's campaign, if it was made on this browser
// TODO: comes with GET /api/patients/{id} once the backend is ready
export function ownerOfPatient(patientId) {
  return allAccounts().find((a) => readCampaignRecord(a.id)?.campaign?.patientId === patientId) ?? null;
}
