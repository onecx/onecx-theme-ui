import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateModule } from '@ngx-translate/core'
import { TranslateTestingModule } from 'ngx-translate-testing'
import { BehaviorSubject } from 'rxjs'

import { UserService } from '@onecx/angular-integration-interface'
import { provideAlwaysGrantPermissionChecker } from '@onecx/angular-utils'

import { Icon } from 'src/app/shared/generated'

import { ThemeIconListComponent } from './theme-icon-list.component'

describe('ThemeIconListComponent', () => {
  let component: ThemeIconListComponent
  let fixture: ComponentFixture<ThemeIconListComponent>

  // the component resolves ICON#VIEW/ICON#EDIT via UserService.hasPermission and the tiles are
  // gated by *ocxIfPermission, so grant everything; lang$ feeds the accelerator's factories
  // (DynamicLocaleId, app initializer, TranslationConnectionService)
  const userServiceSpy = {
    hasPermission: jasmine.createSpy('hasPermission').and.resolveTo(true),
    lang$: new BehaviorSubject<string>('en')
  } as unknown as UserService

  function createIcons(count: number): Icon[] {
    return Array.from({ length: count }, (_, i) => ({
      id: 'id' + i,
      name: 'mdi:icon' + i,
      type: 'SVG',
      body: '<path d="M0 0"/>'
    }))
  }

  // the permission checks (*ocxIfPermission, hasViewPermission) resolve asynchronously, so wait
  // for stability before asserting on the rendered result
  async function setIcons(icons: Icon[]): Promise<void> {
    fixture.componentRef.instance['selectedIcon'].set(undefined)
    fixture.componentRef.setInput('icons', icons)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconListComponent,
        // TranslateModule.forRoot() puts TranslateStore + TranslateService into the root injector, where
        // the accelerator's eager TranslationConnectionService initializer resolves them
        TranslateModule.forRoot(),
        TranslateTestingModule.withTranslations({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }).withDefaultLanguage('en')
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideAlwaysGrantPermissionChecker(),
        { provide: UserService, useValue: userServiceSpy }
      ]
    }).compileComponents()

    fixture = TestBed.createComponent(ThemeIconListComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should display a hint when there are no icons', async () => {
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('#th_detail_icons_list_no_icons_message')).toBeTruthy()
  })

  it('should display a tile with image and label without prefix for each icon', async () => {
    await setIcons(createIcons(2))

    const items = fixture.nativeElement.querySelectorAll('[id^="th_detail_icons_list_item_"]')
    expect(items).toHaveSize(2)
    expect(items[0].querySelector('img').getAttribute('src')).toContain('data:image/svg+xml')
    expect(items[0].textContent.trim()).toBe('icon0')
  })

  it('should wrap the icon body into an svg', async () => {
    await setIcons(createIcons(1))

    const src = fixture.nativeElement.querySelector('img').getAttribute('src') as string
    const svg = decodeURIComponent(src.substring(src.indexOf(',') + 1))
    expect(svg).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path d="M0 0"></path></svg>'
    )
  })

  it('should use the icon dimensions for the svg when they are given', async () => {
    await setIcons([{ id: 'x', name: 'mdi:sized', type: 'SVG', body: '<g/>', width: 24, height: 24 }])

    const src = fixture.nativeElement.querySelector('img').getAttribute('src') as string
    const svg = decodeURIComponent(src.substring(src.indexOf(',') + 1))
    expect(svg).toContain('viewBox="0 0 24 24"')
  })

  it('should display a placeholder when the icon has no body', async () => {
    const icon: Icon = { id: 'x', name: 'mdi:nobody', type: 'SVG', body: '<path d="M0 0"/>' }
    delete (icon as Partial<Icon>).body // the component tolerates incomplete data from the api
    await setIcons([icon])

    const item = fixture.nativeElement.querySelector('[id^="th_detail_icons_list_item_"]')
    expect(item.querySelector('img')).toBeNull()
    expect(item.querySelector('.pi-image')).toBeTruthy()
  })

  it('should handle an icon without name', async () => {
    const icon: Icon = { id: 'x', name: 'mdi:named', type: 'SVG', body: '<g/>' }
    delete (icon as Partial<Icon>).name // the component tolerates incomplete data from the api
    await setIcons([icon])

    expect(component.tiles()[0].name).toBe('')
    expect(component.tiles()[0].label).toBe('')
  })

  it('should sort nameless icons without failing', async () => {
    const nameless1: Icon = { id: 'n1', name: 'mdi:one', type: 'SVG', body: '<g/>' }
    const nameless2: Icon = { id: 'n2', name: 'mdi:two', type: 'SVG', body: '<g/>' }
    delete (nameless1 as Partial<Icon>).name
    delete (nameless2 as Partial<Icon>).name
    await setIcons([nameless1, nameless2])

    // both names fall back to '' when sorting, so the comparison must not throw
    expect(component.tiles().map((tile) => tile.id)).toEqual(['n1', 'n2'])
  })

  it('should show only the first page of the icons', async () => {
    await setIcons(createIcons(130))

    expect(component.tiles()).toHaveSize(100)
    expect(fixture.nativeElement.querySelector('#th_detail_icons_list_paginator')).toBeTruthy()
  })

  it('should show the next page when the page changes', async () => {
    await setIcons(createIcons(130))

    component.onPageChange({ first: 100, rows: 100 })

    // the tiles are sorted by name, so the page starts at icon72
    expect(component.tiles()).toHaveSize(30)
    expect(component.tiles()[0].name).toBe('mdi:icon72')
  })

  it('should keep the page size when the page event has no rows', async () => {
    await setIcons(createIcons(130))

    component.onPageChange({})

    expect(component.first()).toBe(0)
    expect(component.rows()).toBe(100)
  })

  it('should filter the tiles by name and emit the filtered count', async () => {
    const spy = jasmine.createSpy()
    const sub = component.iconsDisplayed.subscribe(spy)
    await setIcons(createIcons(130))

    fixture.componentRef.setInput('iconFilterValue', 'icon12')
    fixture.detectChanges()

    // icon12, icon120..icon129 -> 11 tiles, all within the first page
    expect(component.tiles()).toHaveSize(11)
    expect(component.tiles().every((tile) => tile.name.includes('icon12'))).toBeTrue()
    expect(spy).toHaveBeenCalledWith(11)
    sub.unsubscribe()
  })

  it('should show the filtered hint and emit zero when nothing matches', async () => {
    const spy = jasmine.createSpy()
    const sub = component.iconsDisplayed.subscribe(spy)
    await setIcons(createIcons(3))

    fixture.componentRef.setInput('iconFilterValue', 'nothing')
    fixture.detectChanges()

    expect(component.tiles()).toHaveSize(0)
    expect(spy).toHaveBeenCalledWith(0)
    expect(fixture.nativeElement.querySelector('#th_detail_icons_list_no_tiles_message')).toBeTruthy()
    sub.unsubscribe()
  })

  it('should reset to the first page when the filter changes', async () => {
    await setIcons(createIcons(130))

    component.onPageChange({ first: 100, rows: 100 })
    expect(component.first()).toBe(100)

    fixture.componentRef.setInput('iconFilterValue', 'icon1')
    fixture.detectChanges()

    expect(component.first()).toBe(0)
  })

  describe('icon selection', () => {
    // note: the tiles are sorted by name, so they are addressed by their (icon) id, not by position
    const icons: Icon[] = [
      {
        id: 'i1',
        name: 'mdi:home',
        type: 'SVG',
        body: '<path d="M0 0"/>',
        prefix: 'mdi',
        version: '7.4.47',
        locked: true,
        width: 24,
        height: 24
      },
      { id: 'i2', name: 'mdi:abacus', type: 'SVG', body: '<path d="M1 1"/>', prefix: 'mdi' }
    ]

    function tile(id: string): HTMLElement {
      return fixture.nativeElement.querySelector('#th_detail_icons_list_item_' + id) as HTMLElement
    }

    it('should select the icon and emit it when its tile is clicked', async () => {
      const spy = jasmine.createSpy()
      const sub = component.iconSelected.subscribe(spy)
      await setIcons(icons)

      tile('i1').click()
      fixture.detectChanges()

      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeTrue()
      expect(spy).toHaveBeenCalledWith(icons[0])
      sub.unsubscribe()
    })

    it('should select the icon when its tile is activated with the keyboard', async () => {
      await setIcons(icons)

      const item = tile('i2')
      item.focus()
      item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      fixture.detectChanges()

      expect(item.classList.contains('th-icon-tile-selected')).toBeTrue()
    })

    it('should not highlight a tile when no icon is selected', async () => {
      await setIcons(icons)

      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeFalse()
      expect(tile('i2').classList.contains('th-icon-tile-selected')).toBeFalse()
    })

    it('should deselect the icon and emit undefined on next click', async () => {
      const spy = jasmine.createSpy()
      const sub = component.iconSelected.subscribe(spy)
      await setIcons(icons)

      tile('i1').click()
      fixture.detectChanges()
      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeTrue()

      tile('i1').click()
      fixture.detectChanges()
      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeFalse()
      expect(spy).toHaveBeenCalledWith(undefined)
      sub.unsubscribe()
    })

    it('should clear the selection and emit undefined when the selected icon is filtered away', async () => {
      const spy = jasmine.createSpy()
      const sub = component.iconSelected.subscribe(spy)
      await setIcons(icons)

      tile('i1').click()
      fixture.detectChanges()
      expect(spy).toHaveBeenCalledWith(icons[0])
      spy.calls.reset()

      // 'abacus' does not match 'home', so the selection is cleared by the filter
      fixture.componentRef.setInput('iconFilterValue', 'abacus')
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      // the selection is cleared and forwarded as undefined
      expect(spy).toHaveBeenCalledWith(undefined)
      sub.unsubscribe()
    })

    it('should clear a nameless selection when it is filtered away', async () => {
      const spy = jasmine.createSpy()
      const sub = component.iconSelected.subscribe(spy)
      // the nameless icon only matches the empty filter, so filtering by name clears it
      const nameless: Icon = { id: 'n1', name: 'mdi:nameless', type: 'SVG', body: '<g/>' }
      delete (nameless as Partial<Icon>).name
      const named: Icon = { id: 'n2', name: 'mdi:shiny', type: 'SVG', body: '<g/>' }
      await setIcons([nameless, named])

      tile('n1').click()
      fixture.detectChanges()
      spy.calls.reset()

      fixture.componentRef.setInput('iconFilterValue', 'shiny')
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      expect(spy).toHaveBeenCalledWith(undefined)
      sub.unsubscribe()
    })

    it('should keep the selection when the filter still matches the selected icon', async () => {
      const spy = jasmine.createSpy()
      const sub = component.iconSelected.subscribe(spy)
      await setIcons(icons)

      tile('i2').click()
      fixture.detectChanges()
      spy.calls.reset()

      fixture.componentRef.setInput('iconFilterValue', 'abacus')
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()

      // the selected icon still matches the filter, so nothing is emitted
      expect(spy).not.toHaveBeenCalled()
      expect(tile('i2').classList.contains('th-icon-tile-selected')).toBeTrue()
      sub.unsubscribe()
    })
  })
})
