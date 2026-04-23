/** Deep #080808 + soft blue / mist orbs, blur(100px) — auth & splash. */
export default function AmbientBackground() {
  return (
    <>
      <div className="fixed inset-0 z-0 bg-void" aria-hidden />
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden>
        <div
          className="absolute rounded-full bg-orb-blue blur-[100px] w-[min(90vw,680px)] h-[min(90vw,680px)] -top-[18%] -right-[12%] float opacity-90"
          style={{ animationDuration: '24s' }}
        />
        <div
          className="absolute rounded-full bg-orb-blue-soft blur-[100px] w-[min(78vw,500px)] h-[min(78vw,500px)] top-[42%] -left-[20%] float opacity-80"
          style={{ animationDuration: '30s', animationDelay: '-6s' }}
        />
        <div
          className="absolute rounded-full bg-orb-mist blur-[100px] w-[min(60vw,400px)] h-[min(60vw,400px)] top-[20%] left-[25%] float opacity-70"
          style={{ animationDuration: '28s', animationDelay: '-10s' }}
        />
        <div
          className="absolute rounded-full bg-orb-blue blur-[100px] w-[min(52vw,340px)] h-[min(52vw,340px)] bottom-[-10%] right-[12%] float opacity-55"
          style={{ animationDuration: '20s', animationDelay: '-12s' }}
        />
      </div>
    </>
  );
}
