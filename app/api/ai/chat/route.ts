import { NextResponse } from 'next/server';
import { createClient } from "@/lib/supabase/server";
import { generateResponse } from "@/lib/ai-service";

export async function POST(request: Request) {
    try {
        // Authenticate the request using the session cookie
        const supabase = await createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json(
                { error: "Unauthorized. Please sign in." },
                { status: 401 }
            );
        }

        const { query } = await request.json();

        if (!query) {
            return NextResponse.json(
                { error: "Query is required" },
                { status: 400 }
            );
        }

        // Use the authenticated user's ID — never trust client-supplied userId
        const aiResponse = await generateResponse(query, user.id);

        return NextResponse.json({ response: aiResponse }, { status: 200 });

    } catch (error) {
        console.error("AI Chat API Error:", error);
        return NextResponse.json(
            { error: "Internal server error.", details: String(error) },
            { status: 500 }
        );
    }
}
