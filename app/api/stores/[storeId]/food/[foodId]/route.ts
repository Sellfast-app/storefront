// app/api/stores/[storeId]/food/[foodId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { isMockFoodStorefront, mockStorefrontFoodItems } from "@/lib/storefront-mock";
import { foodBranchProducts, type BranchId } from "@/lib/branch-preview";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  Pragma: "no-cache",
  Expires: "0",
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ storeId: string; foodId: string }> }
) {
  try {
    const { storeId, foodId } = await params;
    const branchId = request.nextUrl.searchParams.get("branch_id");

    if (!storeId || !foodId) {
      return NextResponse.json(
        { status: "error", message: "Store ID and Food ID are required" },
        { status: 400 }
      );
    }

    if (isMockFoodStorefront(storeId)) {
      const mockItems = branchId === "all" || branchId === "main" || branchId === "lagos"
        ? foodBranchProducts(branchId as BranchId | "all")
        : mockStorefrontFoodItems;
      const item = mockItems.find(
        (food) => food.uid === foodId || String(food.id) === foodId
      );

      if (!item) {
        return NextResponse.json(
          { status: "error", message: "Food item not found" },
          { status: 404 }
        );
      }

      return NextResponse.json(
        { status: "success", data: { ...item, storeId } },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Call our own working food list route internally instead of hitting upstream directly
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 
      `${request.nextUrl.protocol}//${request.nextUrl.host}`;

    const listResponse = await fetch(
      `${baseUrl}/api/stores/${encodeURIComponent(storeId)}/food${branchId && branchId !== "all" ? `?branch_id=${encodeURIComponent(branchId)}` : ""}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          cookie: request.headers.get("cookie") || "",
        },
        cache: "no-store",
      }
    );

    if (!listResponse.ok) {
      return NextResponse.json(
        { status: "error", message: "Failed to fetch food items" },
        { status: listResponse.status }
      );
    }

    const result = await listResponse.json();

    const items = Array.isArray(result.data)
      ? result.data
      : Array.isArray(result)
      ? result
      : [];

    const item = items.find(
       // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (f: any) => f.uid === foodId || String(f.id) === foodId
    );

    if (!item) {
      return NextResponse.json(
        { status: "error", message: "Food item not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { status: "success", data: item },
      { headers: NO_STORE_HEADERS }
    );

  }   // eslint-disable-next-line @typescript-eslint/no-explicit-any
  catch (error: any) {
    console.error("Error fetching food item:", error);
    return NextResponse.json(
      { status: "error", message: "Internal server error" },
      { status: 500 }
    );
  }
}
