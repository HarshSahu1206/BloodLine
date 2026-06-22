require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase credentials");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTokens() {
  const { data, error } = await supabase
    .from('donors')
    .select('id, blood_group, fcm_token');

  if (error) {
    console.error("Error fetching donors:", error);
    return;
  }

  console.log("Current tokens in database:");
  data.forEach(donor => {
    let tokenType = "None";
    if (donor.fcm_token) {
      if (donor.fcm_token.startsWith("dummy_")) tokenType = "Dummy Token";
      else if (donor.fcm_token.startsWith("mock_")) tokenType = "Mock Token";
      else tokenType = "REAL Token! (Starts with " + donor.fcm_token.substring(0, 10) + "...)";
    }
    console.log(`Donor ID: ${donor.id.substring(0,8)}... | Blood: ${donor.blood_group} | Token: ${tokenType}`);
  });
}

checkTokens();
