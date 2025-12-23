// // supabase/functions/delete-self/index.ts
// import { createClient } from "npm:@supabase/supabase-js@2";

// Deno.serve(async (req) => {
//   try {
//     const authHeader = req.headers.get("Authorization");
//     if (!authHeader) return new Response("Missing Authorization", { status: 401 });

//     const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
//     const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
//     const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

//     // client with caller's JWT to identify who is calling
//     const userClient = createClient(supabaseUrl, anonKey, {
//       global: { headers: { Authorization: authHeader } },
//     });

//     const { data: userData, error: userErr } = await userClient.auth.getUser();
//     if (userErr || !userData.user) return new Response("Unauthorized", { status: 401 });

//     const userId = userData.user.id;

//     // admin client with service role to delete from auth.users
//     const adminClient = createClient(supabaseUrl, serviceRoleKey);

//     const { error: delErr } = await adminClient.auth.admin.deleteUser(userId);
//     if (delErr) return new Response(delErr.message, { status: 400 });

//     return new Response(JSON.stringify({ ok: true }), {
//       status: 200,
//       headers: { "Content-Type": "application/json" },
//     });
//   } catch (e) {
//     return new Response(String(e), { status: 500 });
//   }
// });
