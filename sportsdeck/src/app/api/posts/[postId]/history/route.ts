import { NextResponse } from "next/server";
import { prisma } from "../../../../../../prisma/db";
import paginatedFindMany from "@/lib/pagination";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ postId: string }> }
) {

  const resolvedParams = await params;
  const pId = parseInt(resolvedParams.postId, 10);
  const { searchParams } = new URL(req.url);
  const pageSizeParam = searchParams.get("pageSize");
  const pageParam = searchParams.get("page");

  if (isNaN(pId)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  const post = await prisma.post.findUnique({ where: { id: pId } });
  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const history = await paginatedFindMany({
      modelName: "PostHistory",
      orderBy: { createdAt: "desc" },
      where: {
        postId: post.id
        },
      ...(pageParam && Number(pageParam) > 0 && { page: Number(pageParam) }),
      ...(pageSizeParam && Number(pageSizeParam) > 0 && { pageSize: Number(pageSizeParam) })
    }, 
  )

  return NextResponse.json({ history }); 
}
