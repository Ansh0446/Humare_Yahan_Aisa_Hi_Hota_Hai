# Google login + cloud backup (optional, free)

App bina iske bhi chalta hai (guest mode). Ye sirf tab chahiye jab data cloud me save karna ho.
Sab kuch free plan pe hai. Total ~15 minute.

## 1. Supabase project
1. https://supabase.com pe sign up (GitHub/Google se) -> **New project** (free plan). Region: Mumbai (ap-south-1) agar mile.
2. Left menu **SQL Editor** -> New query -> `supabase/schema.sql` ka poora content paste -> **Run**.
3. **Project Settings -> API**: do cheezein copy karo: **Project URL** aur **anon public key** (ye public key hai, browser me rehna normal hai).

## 2. Google login (Google Cloud Console, free)
1. https://console.cloud.google.com -> new project (naam kuch bhi).
2. **APIs & Services -> OAuth consent screen**: External, app name "GullyScore", apna email. Publishing status: **Testing** chalega agar 10-15 log hain, par tab **Test users** me un sabke Gmail add karne padenge. (Ya "Publish app" kar do, basic login ke liye review nahi lagta.)
3. **Credentials -> Create credentials -> OAuth client ID -> Web application**.
   - **Authorized redirect URI**: Supabase me **Authentication -> Providers -> Google** kholo, wahan "Callback URL" dikhega (`https://xxxx.supabase.co/auth/v1/callback`), wahi paste karo.
4. Client ID aur Client secret copy karke Supabase ke **Google provider** me paste karo, **Enable** karo, Save.

## 3. Supabase me app ka address batao
**Authentication -> URL Configuration**:
- **Site URL**: tumhara Render URL (jaise `https://gullyscore.onrender.com`)
- **Redirect URLs**: wahi URL, aur testing ke liye `http://localhost:5173`

## 4. Render me keys daalo (BUILD SE PEHLE)
Render -> service -> **Environment** -> add:
- `VITE_SUPABASE_URL` = Project URL
- `VITE_SUPABASE_ANON_KEY` = anon public key

Phir **Manual Deploy -> Deploy latest commit** (ye keys build ke time lagti hain, isliye keys dalne ke baad dobara deploy zaroori hai).
Local test ke liye `.env.example` ko `.env.local` naam se copy karke bharo.

## Jaan lo
- Free Supabase project 7 din bilkul inactive rahe to **pause** ho jata hai. Data safe rehta hai; dashboard me "Restore project" dabao. Pause ke time bhi app offline scoring karta rahega.
- Do phones se **ek hi match ek saath** score mat karo (last save jeetega). Alag-alag matches theek hain, merge ho jate hain.
- Teams/players ko ek phone pe delete karne se woh doosre phone se wapas aa sakte hain (matches aur tournaments ka delete sahi sync hota hai).
- Photos bhi cloud me jaati hain (chhoti, ~3 KB each).
- Sign out karne par phone ka data nahi hat-ta.
