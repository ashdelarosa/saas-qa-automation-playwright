// Demo accounts seeded in mock-target/data/users.json.
// The password is a shared test value, overridable with MOCK_PASSWORD.
export type Tier = 'free' | 'plus' | 'team';

export const PASSWORD = process.env.MOCK_PASSWORD || 'demo-password';

export const users: Record<Tier, { email: string; name: string }> = {
  free: { email: 'free@quillmate.example', name: 'Fran Free' },
  plus: { email: 'plus@quillmate.example', name: 'Pat Plus' },
  team: { email: 'team@quillmate.example', name: 'Terry Team' },
};
