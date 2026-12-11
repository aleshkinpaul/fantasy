import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CompetitionMatch } from '../../competition/models/competition.models';
import { PersonalizedParticipantDirective } from '../../directives/personalized-participant.directive';
import { MatchCenterSelection } from '../../match-center/match-center.models';

export interface ScheduleProfile {
  id: string;
  name: string;
  logo: string;
  team: { title: string };
}

interface ScheduleCell {
  match: CompetitionMatch;
  opponent: ScheduleProfile;
  result?: 0 | 1 | 2;
}

@Component({
  selector: 'app-schedule',
  templateUrl: './schedule.component.html',
  styleUrls: ['./schedule.component.scss'],
  standalone: true,
  imports: [CommonModule, RouterModule, PersonalizedParticipantDirective],
})
export class ScheduleComponent implements OnChanges {
  @Input() profilesArr: ScheduleProfile[] = [];
  @Input() currentLeagueMatches: CompetitionMatch[][] = [];
  @Input() lastTour = 0;
  @Input() firstTour = 1;
  @Output() matchOpen = new EventEmitter<MatchCenterSelection>();

  rows: { profile: ScheduleProfile; cells: (ScheduleCell | undefined)[] }[] = [];

  ngOnChanges(): void {
    const profiles = new Map(this.profilesArr.map(profile => [profile.id, profile]));
    const rounds = this.currentLeagueMatches.map(matches => {
      const byTeam = new Map<string, ScheduleCell>();
      for (const match of matches) {
        const home = profiles.get(match.home);
        const away = profiles.get(match.away);
        if (!home || !away) continue;
        byTeam.set(home.id, { match, opponent: away, result: match.result });
        const awayResult = match.result === 1 ? 2 : match.result === 2 ? 1 : match.result;
        byTeam.set(away.id, { match, opponent: home, result: awayResult });
      }
      return byTeam;
    });
    this.rows = this.profilesArr.map(profile => ({
      profile,
      cells: rounds.map(round => round.get(profile.id)),
    }));
  }

  trackRow(_: number, row: { profile: ScheduleProfile }): string {
    return row.profile.id;
  }

  trackTour(index: number): number {
    return index;
  }
}

