import pygame, math, random, sys
from dataclasses import dataclass

# Elemental Champions - hand-drawn style 2D fighter
# Install: py -m pip install pygame
# Run: py game.py

pygame.init()
W, H = 1200, 700
screen = pygame.display.set_mode((W, H), pygame.RESIZABLE)
pygame.display.set_caption("ELEMENTAL CHAMPIONS")
clock = pygame.time.Clock()
FONT = pygame.font.SysFont("georgia", 24, bold=True)
SMALL = pygame.font.SysFont("georgia", 16, bold=True)
BIG = pygame.font.SysFont("georgia", 58, bold=True)
TITLE = pygame.font.SysFont("georgia", 82, bold=True)

ELEMENTS = [
    dict(name="PYRA", title="THE EMBERHEART", element="FIRE", color=(255,104,48), dark=(105,35,28), light=(255,205,105), accent=(255,220,150), bio="A fierce brawler whose flame never fades.", special="FLAME BURST"),
    dict(name="TERRA", title="THE STONEWARDEN", element="EARTH", color=(147,190,103), dark=(48,78,59), light=(218,190,126), accent=(220,235,166), bio="An unshakable guardian of the old mountains.", special="QUAKE STRIKE"),
    dict(name="AERIS", title="THE SKY DANCER", element="AIR", color=(115,205,224), dark=(39,77,111), light=(222,246,245), accent=(210,250,255), bio="Swift as a whisper, free as the wind.", special="GALE WAVE"),
    dict(name="NERA", title="THE TIDE CALLER", element="WATER", color=(75,145,245), dark=(29,53,113), light=(170,224,255), accent=(175,235,255), bio="A calm soul with the force of the sea.", special="TIDAL ARC"),
]
def clamp(v,a,b): return max(a,min(b,v))
def mix(a,b,t): return tuple(int(a[i]*(1-t)+b[i]*t) for i in range(3))
def txt(s, font, color, pos, center=True):
    im=font.render(s, True, color)
    screen.blit(im, im.get_rect(center=pos) if center else pos)
def panel(rect, fill=(14,20,34,225), border=(190,170,120), radius=18, width=2):
    surf=pygame.Surface((rect[2],rect[3]), pygame.SRCALPHA)
    pygame.draw.rect(surf, fill, (0,0,rect[2],rect[3]), border_radius=radius)
    pygame.draw.rect(surf, (*border,220), (1,1,rect[2]-2,rect[3]-2), width, border_radius=radius)
    screen.blit(surf, rect[:2])

def background(t, arena=False):
    # painterly layered sky and distant landscape
    top=(16,25,48) if not arena else (18,27,42)
    bottom=(59,74,89) if not arena else (44,55,67)
    for y in range(H):
        f=y/H
        pygame.draw.line(screen,mix(top,bottom,f),(0,y),(W,y))
    random.seed(8)
    for i in range(14):
        x=(i*117 + int(t*(8+i%3)))%(W+180)-90
        y=105+(i*53)%230
        pygame.draw.ellipse(screen,(35,48,70),(x,y,180,55))
        pygame.draw.ellipse(screen,(42,55,78),(x+25,y-17,115,55))
    # distant jagged mountains
    pts=[(0,480)]
    for x in range(0,W+80,80):
        pts.extend([(x,random.randint(350,480)),(x+40,random.randint(300,430))])
    pts += [(W,500),(W,H),(0,H)]
    pygame.draw.polygon(screen,(31,42,58),pts)
    # arena floor
    pygame.draw.rect(screen,(32,37,48),(0,525,W,H-525))
    pygame.draw.line(screen,(137,126,104),(0,526),(W,526),3)
    for x in range(-50,W+50,100):
        pygame.draw.line(screen,(53,58,66),(x,528),(x+80,H),1)
    for y in range(560,H,35):
        pygame.draw.line(screen,(47,52,60),(0,y),(W,y),1)

def draw_fighter(x, ground, idx, facing=1, scale=1, pose="idle", t=0, flash=False):
    e=ELEMENTS[idx]; c=e["color"]; d=e["dark"]; l=e["light"]
    bob=math.sin(t*5)*3 if pose=="idle" else 0
    cx=int(x); gy=int(ground+bob)
    # aura / elemental accents
    aura=pygame.Surface((150,190),pygame.SRCALPHA)
    pygame.draw.ellipse(aura,(*c,35),(18,15,114,155))
    screen.blit(aura,(cx-75,gy-180))
    # shadow
    pygame.draw.ellipse(screen,(12,16,24),(cx-38,gy-5,76,13))
    # limbs positions
    attack=pose in ("attack","special")
    arm_y=gy-105
    pygame.draw.line(screen,d,(cx-14,gy-72),(cx-23,gy-30),12)
    pygame.draw.line(screen,d,(cx+13,gy-72),(cx+25,gy-30),12)
    pygame.draw.line(screen,l,(cx-23,gy-30),(cx-31,gy-5),9)
    pygame.draw.line(screen,l,(cx+25,gy-30),(cx+32,gy-5),9)
    # tunic/body silhouette
    body=[(cx-24,gy-132),(cx+23,gy-132),(cx+32,gy-72),(cx+18,gy-57),(cx-19,gy-57),(cx-32,gy-72)]
    pygame.draw.polygon(screen,d,body)
    inner=[(cx-17,gy-126),(cx+16,gy-126),(cx+23,gy-77),(cx,gy-67),(cx-23,gy-77)]
    pygame.draw.polygon(screen,c,inner)
    pygame.draw.line(screen,l,(cx,gy-122),(cx,gy-75),3)
    # belt
    pygame.draw.line(screen,(225,192,122),(cx-23,gy-80),(cx+23,gy-80),5)
    # legs and boots
    pygame.draw.line(screen,d,(cx-12,gy-63),(cx-19,gy-22),13)
    pygame.draw.line(screen,d,(cx+12,gy-63),(cx+19,gy-22),13)
    pygame.draw.line(screen,l,(cx-19,gy-22),(cx-31,gy-7),10)
    pygame.draw.line(screen,l,(cx+19,gy-22),(cx+31,gy-7),10)
    # head and hair/hood
    pygame.draw.circle(screen,d,(cx,gy-151),25)
    pygame.draw.circle(screen,l,(cx,gy-151),19)
    pygame.draw.arc(screen,c,(cx-24,gy-177,48,38),math.pi,math.tau,8)
    pygame.draw.circle(screen,(36,37,45),(cx+facing*7,gy-153),2)
    # headband / elemental crest
    if idx==0:
        pygame.draw.polygon(screen,c,[(cx-18,gy-170),(cx-35,gy-190),(cx-12,gy-180),(cx,gy-193),(cx+14,gy-178),(cx+32,gy-190),(cx+19,gy-166)])
    elif idx==1:
        pygame.draw.polygon(screen,(122,143,92),[(cx-20,gy-168),(cx-25,gy-190),(cx-4,gy-178),(cx+12,gy-192),(cx+24,gy-168)])
    elif idx==2:
        pygame.draw.polygon(screen,l,[(cx-19,gy-169),(cx-40,gy-180),(cx-18,gy-178),(cx+5,gy-194),(cx+18,gy-174),(cx+37,gy-181),(cx+18,gy-162)])
    else:
        pygame.draw.arc(screen,(170,225,255),(cx-26,gy-185,52,38),math.pi,math.tau,7)
    # arm extended during attacks
    if attack:
        endx=cx+facing*(72 if pose=="attack" else 100)
        pygame.draw.line(screen,d,(cx+facing*18,arm_y),(endx,arm_y-8),15)
        pygame.draw.circle(screen,l,(endx,arm_y-8),11)
        if pose=="special":
            for k in range(4):
                px=endx+facing*(12+k*13)
                pygame.draw.circle(screen,c,(px,arm_y-8),max(3,10-k*2),2)
    else:
        pygame.draw.line(screen,d,(cx+facing*17,arm_y),(cx+facing*35,arm_y+22),12)
        pygame.draw.circle(screen,l,(cx+facing*35,arm_y+22),8)
    # hand-drawn outline accents
    pygame.draw.arc(screen,(245,225,190),(cx-25,gy-177,50,45),3.3,5.9,2)
    if flash:
        pygame.draw.circle(screen,(255,255,255),(cx,gy-105),48,3)

def draw_card(rect, idx, selected, t):
    e=ELEMENTS[idx]; x,y,w,h=rect
    fill=(24,31,47) if not selected else (42,43,51)
    panel(rect,(*fill,245),e["color"] if selected else (92,102,120),20,3 if selected else 1)
    # colored top strip
    pygame.draw.rect(screen,e["color"],(x+8,y+8,w-16,6),border_radius=3)
    draw_fighter(x+w//2,y+h-35,idx,1,1,"idle",t)
    txt(e["name"],pygame.font.SysFont("georgia",29,True),e["light"],(x+w//2,y+39))
    txt(e["element"],SMALL,e["color"],(x+w//2,y+70))
    if selected:
        pygame.draw.rect(screen,e["color"],(x+5,y+5,w-10,h-10),2,border_radius=16)
        txt("✦ SELECTED ✦",SMALL,(255,235,190),(x+w//2,y+h-13))

@dataclass
class Fighter:
    x: float
    idx: int
    facing: int
    hp: float=100
    energy: float=0
    cooldown: float=0
    pose: str="idle"
    pose_time: float=0
    stun: float=0

class Game:
    def __init__(self):
        self.state="select"; self.pick=[0,1]; self.turn=0
        self.t=0; self.fighters=[]; self.projectiles=[]; self.winner=None
        self.stage=0
    def start(self):
        self.fighters=[Fighter(330,self.pick[0],1),Fighter(870,self.pick[1],-1)]
        self.projectiles=[]; self.state="fight"; self.winner=None
    def attack(self, f, special=False):
        if f.cooldown>0 or f.stun>0: return
        if special and f.energy<35: return
        if special: f.energy-=35
        else: f.energy=min(100,f.energy+13)
        f.cooldown=.65 if not special else 1.15
        f.pose="special" if special else "attack"; f.pose_time=.28
        reach=175 if special else 105
        dmg=24 if special else 10
        target=self.fighters[1] if f is self.fighters[0] else self.fighters[0]
        if abs(target.x-f.x)<reach+20 and (target.x-f.x)*f.facing>0:
            target.hp=max(0,target.hp-dmg); target.stun=.22
            target.x+=f.facing*(35 if special else 18)
            if special:
                self.projectiles.append([f.x+f.facing*50,500,f.facing,f.idx,0])
    def update(self,dt,keys):
        self.t+=dt
        if self.state!="fight": return
        p1,p2=self.fighters
        for f in self.fighters:
            f.cooldown=max(0,f.cooldown-dt); f.stun=max(0,f.stun-dt)
            f.pose_time=max(0,f.pose_time-dt)
            if f.pose_time==0: f.pose="idle"
            f.energy=min(100,f.energy+dt*2.5)
        for f, left,right,jump,attack,special in [
            (p1,pygame.K_a,pygame.K_d,pygame.K_w,pygame.K_f,pygame.K_g),
            (p2,pygame.K_LEFT,pygame.K_RIGHT,pygame.K_UP,pygame.K_KP1,pygame.K_KP2)]:
            if f.stun<=0:
                if keys[left]: f.x-=270*dt; f.pose="move"
                if keys[right]: f.x+=270*dt; f.pose="move"
                if keys[jump] and f.cooldown<=0:
                    f.pose="jump"; f.pose_time=.22
                if keys[attack]: self.attack(f)
                if keys[special]: self.attack(f,True)
            f.x=clamp(f.x,65,W-65)
        p1.facing=1 if p2.x>p1.x else -1
        p2.facing=1 if p1.x>p2.x else -1
        for p in self.projectiles[:]:
            p[0]+=p[2]*520*dt; p[4]+=dt
            target=p2 if p[2]>0 else p1
            if abs(p[0]-target.x)<35 and p[4]>.08:
                target.hp=max(0,target.hp-12); target.stun=.2; self.projectiles.remove(p)
            elif p[0]<0 or p[0]>W: self.projectiles.remove(p)
        if p1.hp<=0 or p2.hp<=0:
            self.winner=1 if p2.hp<=0 else 2
            self.state="over"
    def draw_bar(self,x,y,w,h,val,col,reverse=False):
        pygame.draw.rect(screen,(20,22,30),(x,y,w,h),border_radius=8)
        ww=int((w-4)*val/100)
        if reverse: pygame.draw.rect(screen,col,(x+w-2-ww,y+2,ww,h-4),border_radius=6)
        else: pygame.draw.rect(screen,col,(x+2,y+2,ww,h-4),border_radius=6)
        pygame.draw.rect(screen,(220,208,177),(x,y,w,h),2,border_radius=8)
    def draw(self):
        background(self.t,self.state in ("fight","over"))
        if self.state=="select":
            # decorative title
            txt("ELEMENTAL",TITLE,(246,232,201),(W//2,80))
            txt("CHAMPIONS",TITLE,(231,174,104),(W//2,148))
            txt("CHOOSE YOUR WARRIOR",FONT,(210,215,221),(W//2,222))
            cards_w=205; gap=24; total=4*cards_w+3*gap; start=(W-total)//2
            for i in range(4):
                draw_card((start+i*(cards_w+gap),260,cards_w,300),i,i==self.pick[self.turn],self.t)
            e=ELEMENTS[self.pick[self.turn]]
            panel((250,580,700,82),(12,18,29,235),e["color"],15,2)
            txt(f"{e['title']}  •  {e['bio']}",SMALL,(239,231,211),(W//2,607))
            txt(f"PLAYER {self.turn+1} SELECTING  |  A / D OR ← / → TO BROWSE     ENTER TO CONFIRM",SMALL,(210,211,217),(W//2,640))
            txt("P1: A / D    P2: ARROWS    ENTER: CONFIRM",SMALL,(155,165,180),(W//2,678))
        else:
            p1,p2=self.fighters
            # arena banners
            panel((28,20,440,92),(11,17,28,225),ELEMENTS[p1.idx]["color"],14,2)
            panel((W-468,20,440,92),(11,17,28,225),ELEMENTS[p2.idx]["color"],14,2)
            txt(ELEMENTS[p1.idx]["name"],FONT,(245,235,214),(48,31),False)
            txt(ELEMENTS[p2.idx]["name"],FONT,(245,235,214),(W-448,31),False)
            self.draw_bar(48,68,400,22,p1.hp,ELEMENTS[p1.idx]["color"])
            self.draw_bar(W-448,68,400,22,p2.hp,ELEMENTS[p2.idx]["color"],True)
            self.draw_bar(48,98,220,8,p1.energy,(90,190,220))
            self.draw_bar(W-268,98,220,8,p2.energy,(90,190,220),True)
            draw_fighter(p1.x,530,p1.idx,p1.facing,1,p1.pose,self.t,p1.stun>0)
            draw_fighter(p2.x,530,p2.idx,p2.facing,1,p2.pose,self.t,p2.stun>0)
            for x,y,face,idx,age in self.projectiles:
                c=ELEMENTS[idx]["color"]
                pygame.draw.circle(screen,c,(int(x),int(y)),22)
                pygame.draw.circle(screen,(255,245,210),(int(x-face*5),int(y-4)),9)
                pygame.draw.circle(screen,c,(int(x-face*24),int(y)),12,3)
            if self.state=="fight":
                txt("F  ATTACK      G  ELEMENTAL     |     KP1 ATTACK      KP2 ELEMENTAL",SMALL,(222,222,215),(W//2,H-28))
            else:
                panel((W//2-265,230,530,250),(12,17,29,242),(236,205,147),24,3)
                txt("VICTORY!",BIG,(250,226,176),(W//2,290))
                txt(f"PLAYER {self.winner} WINS",FONT,(245,240,226),(W//2,360))
                txt("PRESS ENTER TO RETURN TO CHARACTER SELECT",SMALL,(208,211,220),(W//2,420))
        pygame.display.flip()
    def run(self):
        running=True
        while running:
            dt=min(clock.tick(60)/1000,0.04)
            for ev in pygame.event.get():
                if ev.type==pygame.QUIT: running=False
                if ev.type==pygame.VIDEORESIZE:
                    global W,H,screen
                    W=max(900,ev.w); H=max(600,ev.h); screen=pygame.display.set_mode((W,H),pygame.RESIZABLE)
                if ev.type==pygame.KEYDOWN:
                    if ev.key==pygame.K_ESCAPE:
                        if self.state=="fight": self.state="select"; self.turn=0
                        else: running=False
                    if self.state=="select":
                        if ev.key in (pygame.K_a,pygame.K_LEFT): self.pick[self.turn]=(self.pick[self.turn]-1)%4
                        if ev.key in (pygame.K_d,pygame.K_RIGHT): self.pick[self.turn]=(self.pick[self.turn]+1)%4
                        if ev.key==pygame.K_RETURN:
                            if self.turn==0: self.turn=1
                            else: self.start()
                    elif self.state=="over" and ev.key==pygame.K_RETURN:
                        self.state="select"; self.turn=0
            keys=pygame.key.get_pressed()
            self.update(dt,keys); self.draw()
        pygame.quit()

if __name__=="__main__":
    Game().run()
