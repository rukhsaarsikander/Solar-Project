<?php
namespace Database\Seeders;
use App\Models\SolarSystem;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
class DummySolarSystemInventorySeeder extends Seeder
{
    public function run(): void
    {
        // Explicitly synthetic inventory until an authorized procurement file is supplied.
        for($number=1;$number<=500;$number++){
            $capacity=$number%3===0?2.0:1.0;
            SolarSystem::firstOrCreate(['serial_number'=>sprintf('DUMMY-PSS-2026-%05d',$number)],[
                'model_name'=>$capacity===2.0?'Punjab Solar Hybrid 2KW':'Punjab Solar Home 1KW',
                'manufacturer'=>'Dummy Inventory Manufacturer','capacity_kw'=>$capacity,
                'status'=>'Unallocated','is_dummy'=>true,
                'specifications'=>['source'=>'Synthetic test inventory','panels'=>$capacity===2.0?4:2,'inverter_type'=>'Hybrid'],
                'remarks'=>'Dummy inventory record. Replace with authorized procurement inventory before production use.',
            ]);
        }

        // Reconcile existing official district allocations with physical dummy units.
        DB::table('district_seat_allocations')->orderBy('district_id')->get()->each(function($allocation){
            $reserved=SolarSystem::where('district_id',$allocation->district_id)->count();
            $needed=max(0,(int)$allocation->approved_seats-$reserved);
            if($needed>0){
                SolarSystem::whereNull('district_id')->where('status','Unallocated')->orderBy('id')->limit($needed)
                    ->update(['district_id'=>$allocation->district_id,'status'=>'Allocated','updated_at'=>now()]);
            }
        });
    }
}
