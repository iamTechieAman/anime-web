import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import connectToDatabase from '@/lib/db';
import { User } from '@/models/User';

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('toonplayer_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyToken(token);
    if (!payload || !payload.userId) return NextResponse.json({ error: 'Invalid token' }, { status: 401 });

    const item = await req.json();
    await connectToDatabase();
    
    // Add to history (remove old instance if exists, unshift new one, cap at 50)
    await User.updateOne(
      { _id: payload.userId },
      { $pull: { history: { id: item.id } } }
    );
    
    await User.updateOne(
      { _id: payload.userId },
      { 
        $push: { 
          history: { 
            $each: [{ ...item, updatedAt: Date.now() }], 
            $position: 0, 
            $slice: 50 
          } 
        } 
      }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('toonplayer_session')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await verifyToken(token);
    if (!payload) return NextResponse.json({ error: 'Invalid token' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    await connectToDatabase();
    
    if (id === 'all') {
      await User.updateOne({ _id: payload.userId }, { $set: { history: [] } });
    } else {
      await User.updateOne({ _id: payload.userId }, { $pull: { history: { id } } });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
