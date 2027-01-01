import {loadCourse} from './simulation.js'

let course
onmessage=({data})=>{
  try{
    if(data.type==='load'){
      const next=loadCourse(data.atlas)
      course?.dispose()
      course=next
      const {metadata,meshes}=course
      // Keep collision geometry in the worker and send display copies.
      postMessage({type:'loaded',metadata,meshes})
    }else if(data.type==='compare'){
      const runs=data.policies.map(policy=>course.checkPilot(policy,data.model))
      postMessage({type:'result',runs})
    }
  }catch(error){postMessage({type:'error',message:error.message})}
}
