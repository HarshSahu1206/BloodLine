require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  const { data, error } = await supabase
    .from('donors')
    .select('id, full_name, is_eligible, blood_group, latitude, longitude')
    .limit(10);
    
  console.log('Error:', error ? error.message : 'None');
  console.log('Data in DB:', data ? data.length + ' records found' : 'No data');
}

check();
