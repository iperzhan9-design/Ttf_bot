import asyncio,json,os,glob
import edge_tts
async def one(sem,x,f):
    async with sem:
        for k in range(6):
            try:
                await edge_tts.Communicate(x,'kk-KZ-DauletNeural',rate='-13%').save(f)
                if os.path.getsize(f)>1000: return
            except Exception as e: print(f,k,e)
            await asyncio.sleep(3*(k+1))
        raise SystemExit('fail '+f)
async def main():
    sem=asyncio.Semaphore(4);J=[]
    for p in sorted(glob.glob('s*/t.json')):
        d='out/'+os.path.dirname(p);os.makedirs(d,exist_ok=True)
        J+=[one(sem,x,f'{d}/{i:02d}.mp3') for i,x in enumerate(json.load(open(p)))]
    await asyncio.gather(*J);print(len(J),'ok')
asyncio.run(main())
