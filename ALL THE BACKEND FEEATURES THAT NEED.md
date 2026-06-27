**ALL THE BACKEND FEEATURES THAT NEEDS A SOLVE IN NOZEL**
1.)If the CSV has no missing fields -> ALL GOOD -> the csv proceeds in the compliane engine 
But if the CSV is not healthy and is missing fields a page opens up(u can see in the codebase) canonical normalization missing fields 
either we can manually put the missing fields or Run auto fix which calls gpt 
"""I looked at your example CSV.

Row 2

name         -> missing
location     -> NY
hours        -> 50
gross_pay    -> 750
hourly_rate  -> missing
classification -> 1099

Now here's how I'd think as someone paying for Nozel.

Missing Employee Name

Your AI currently does

Unknown Employee (1)

👍 That's fine.

I don't care.

The compliance engine doesn't need the real name.

Missing Hourly Rate

This is where I become nervous.

Can GPT guess it?

Maybe

750 / 50 = 15

Looks reasonable.

But...

What if

bonuses included?
commissions?
overtime?
reimbursements?
different pay rate?

Now Nozel is inventing payroll data.

That's dangerous.

My rule would be
AI can repair formatting.

Examples:

✅ Trim spaces

 CA

↓

CA

✅ Convert

California

↓

CA

✅

w-2

↓

W2

✅

1099 contractor

↓

1099

✅ Missing employee name

↓

Unknown Employee

Those are deterministic.

AI should NEVER invent payroll.

Never.

Examples

❌ Hourly rate

❌ Gross pay

❌ Hours worked

❌ Overtime hours

❌ Meal breaks

❌ Pay dates

Those affect compliance.

Instead...

I would build something much smarter.

When something is missing...

Nozel says

⚠️ Hourly Rate Missing

This value is required to calculate:

Minimum Wage
Overtime
Waiting Time Penalties

We found

Gross Pay: $750

Hours: 50

Suggested calculation
750 ÷ 50 = $15/hr
[Accept]
[Edit]
[Ignore]
Notice the difference?
Nozel isn't pretending it knows.
It is showing how it derived the suggestion.
That's trustworthy. """
then  feeds the csv in the engine carefully 
2.) we have to figure out payroll provider adapters, which we have given a sneak peek in our frontend. ADP, Rippling, QuickBooks, Gusto. We have to do something to make a system that we can bring the users' CSVs from their recent payroll runs, through authorization, and something. We have to look into it. 
3.) The third one is the Download correction button we have on our Results page. We need better adapter support. We need a more profound system such that when we export the fixed CSV to another payroll provider system or context, it should be more equal, or it should be ADP if the user selects the ADP. 
4.)- All the database connections or the migration in the super base files, all the RAG vector files migration, should be sorted and proper.
- The connection to the front end and to the back end should be proper and professional and should not have any bug or error.
- The dashboard that has many fields that require updated data, like total check violations found, average compliance score, average risk score, recent checks, should all be updated and should be pulled out of the super base database.
- If there's something useless that we don't use now, remove it, and if you think something is important, add it.
5.) In the result page, we have a compliance assistant. Make sure that it has all the context of the CSV and the violation reports that we have shared, and all the connections with GPT and RAG for correct citations. The flow should be maintained. If they have any query with a report, they can ask it, and maybe we can give it some agentic tools so that it can change things on the go, maybe some stuff. 
6.) All the bare minimum should be: make sure all the account login or sign in, browser refresh, etc., are there. There should be no image or developer mistakes in the software. 
7.) Currently, in the book demo page, we are giving a form that you fill in and we will connect with you, but remove it. I am thinking of giving a Calendly or some meeting setting. I will provide you a link in the Implementing field. 
8.) The thing is that now I have removed the self-serve in the software. Now it has all the system that is used from Harvey AI's perspective. Like, I have a meeting with the potential customer or lead. I can have them pay for the software, and I can give him a demo. Then only he can sign in from the account that I authorize him to.

We have to make a proper authorization system in which, after the sales meeting, I can email them and make a clear invite that they can configure and use that specific account for Nozel and not any account can go through like Hive AI and stuff. We should have to do something about it, make sure the super base database and something. 
9.) All the routes of the pages should be perfectly aligned. No lag or undirectional system 
10.) And what to do with the payments at the start? It was DoDo Payments software as a service which I made in version 1, but now what? When to take payments? How to take payments? Monthly payment system? It's so confusing! 