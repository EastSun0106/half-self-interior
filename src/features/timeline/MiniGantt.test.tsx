import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { MiniGantt } from './MiniGantt';

describe('MiniGantt', () => {
  it('막대 위치·폭을 하루 16px로 계산하고 표준/확정 막대를 구분한다', () => {
    const { container } = render(
      <MiniGantt
        today={new Date(2027, 0, 1)}
        nonWorkingWeekdays={[0, 6]}
        holidays={[]}
        rows={[
          { id: 'a', name: '철거', start: '2027-03-08', end: '2027-03-09', kind: 'default' },
          { id: 'b', name: '도배', start: '2027-03-15', end: '2027-03-16', kind: 'confirmed' },
        ]}
      />,
    );
    const bars = screen.getAllByRole('img');
    expect(bars[0]).toHaveStyle({ left: '0px', width: '32px' });
    expect(bars[0]).toHaveClass('gantt-bar-default');
    expect(bars[0]).toHaveAccessibleName('철거 3/8(월) ~ 3/9(화) (표준)');
    expect(bars[1]).toHaveStyle({ left: '112px', width: '32px' });
    expect(bars[1]).toHaveClass('gantt-bar-confirmed');
    // 3/8~3/16 범위의 주말(3/13·14) 2일 음영
    expect(container.querySelectorAll('.gantt-offday')).toHaveLength(2);
    // 오늘(1/1)은 범위 밖 → 오늘 선 없음
    expect(container.querySelector('.gantt-today')).toBeNull();
  });
});
