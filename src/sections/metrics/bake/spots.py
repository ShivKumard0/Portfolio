# Where the seven saved pieces lay in the bin, for dropPlan.ts: from the foot of the bin, px of the 1536 window, and their turn.
import math
from heap import heap
c,n=math.cos(math.radians(12)),math.sin(math.radians(12)); CE,SE=math.cos(math.radians(14)),math.sin(math.radians(14))
for x,y,z,_,L,c1,s1,c2,s2,*_ in heap(18)[13:]:
    a=13.5*s2; u=x+a*c1; w=z+a*s1; y-=13.5*c2
    print(f"[{u*c-w*n:.1f}, {y*CE-(u*n+w*c)*SE:.1f}, {-math.degrees(math.atan2(s2,c2)):.1f}],")
