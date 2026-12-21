# p5-hyang

p5.js로 그린 향 연기. 마우스나 손가락을 움직이면 바람이 일어 연기가 흩어진다.

## 실행

```bash
npx serve .
```

## 조절

`sketch.js` 맨 위 상수로 모양을 바꾼다.

- `THREADS`: 연기 가닥 수
- `LIFE`: 연기가 사라지기까지의 시간
- `RISE`: 상승 속도
- `SWIRL`: 휘감기는 세기
- `NOISE_SCALE`: 소용돌이 크기 (작을수록 크게 휜다)
